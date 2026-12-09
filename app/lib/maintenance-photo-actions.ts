"use server";

import { revalidatePath } from "next/cache";
import { getAuthenticatedSupabase } from "./operational-server";
import type { MaintenancePhotoView } from "./maintenance-photo-types";

const BUCKET = "mantenciones-fotos";
const SIGNED_URL_SECONDS = 3600;

export async function getMaintenancePhotos(
  maintenanceId: string,
): Promise<{ photos: MaintenancePhotoView[]; error?: string }> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(maintenanceId)) {
    return { photos: [], error: "El identificador de mantención no es válido." };
  }

  const supabase = await getAuthenticatedSupabase();
  const { data, error } = await supabase
    .from("mantencion_fotos")
    .select("id, storage_path, original_name, size_bytes, creado_en")
    .eq("mantencion_id", maintenanceId)
    .eq("oculto", false)
    .order("creado_en", { ascending: true });

  if (error) {
    return { photos: [], error: `No se pudieron consultar las fotos: ${error.message}` };
  }
  if (!data?.length) {
    return { photos: [] };
  }

  const { data: signedPhotos, error: signedError } = await supabase.storage
    .from(BUCKET)
    .createSignedUrls(
      data.map((photo) => photo.storage_path),
      SIGNED_URL_SECONDS,
    );

  if (signedError) {
    return {
      photos: [],
      error: `No se pudieron generar enlaces privados para las fotos: ${signedError.message}`,
    };
  }

  const photos: MaintenancePhotoView[] = [];
  for (let index = 0; index < data.length; index += 1) {
    const signedUrl = signedPhotos?.[index]?.signedUrl;
    if (!signedUrl) {
      return {
        photos: [],
        error: "No se pudo generar un enlace privado para una de las fotos.",
      };
    }
    photos.push({
      id: data[index].id,
      originalName: data[index].original_name,
      sizeBytes: Number(data[index].size_bytes),
      createdAt: data[index].creado_en,
      signedUrl,
    });
  }

  return { photos };
}

export async function hideMaintenancePhoto(
  photoId: string,
  reason: string,
): Promise<{ success?: string; error?: string }> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(photoId)) {
    return { error: "El identificador de la foto no es válido." };
  }

  const normalizedReason = reason.trim();
  if (!normalizedReason) {
    return { error: "Indica el motivo para ocultar esta foto." };
  }
  if (normalizedReason.length > 1000) {
    return { error: "El motivo no puede superar 1000 caracteres." };
  }

  const supabase = await getAuthenticatedSupabase();
  const { data: photo, error: lookupError } = await supabase
    .from("mantencion_fotos")
    .select("id, mantencion_id")
    .eq("id", photoId)
    .eq("oculto", false)
    .maybeSingle();

  if (lookupError) {
    return { error: `No se pudo consultar la foto: ${lookupError.message}` };
  }
  if (!photo) {
    return { error: "La foto ya no existe o está oculta." };
  }

  const { data: hiddenPhoto, error: updateError } = await supabase
    .from("mantencion_fotos")
    .update({
      oculto: true,
      ocultado_en: new Date().toISOString(),
      motivo_eliminacion: normalizedReason,
    })
    .eq("id", photoId)
    .eq("oculto", false)
    .select("id")
    .maybeSingle();

  if (updateError) {
    return { error: `No se pudo ocultar la foto: ${updateError.message}` };
  }
  if (!hiddenPhoto) {
    return { error: "La foto ya no está disponible." };
  }

  revalidatePath("/mantenciones");
  revalidatePath(`/mantenciones/${photo.mantencion_id}/modificar`);
  return { success: "La foto quedó oculta y se guardó el motivo en el historial." };
}
