"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  saveMaintenanceRecord,
  type OperationalActionState,
} from "@/app/lib/operational-actions";
import { MaintenancePhotoGallery } from "@/app/components/maintenance-photo-gallery";
import {
  type MaintenancePhotoView,
  type PreparedMaintenancePhoto,
} from "@/app/lib/maintenance-photo-types";
import { createClient } from "@/utils/supabase/client";

export type MaintenanceFormValues = {
  nombre: string;
  rut: string;
  telefono: string;
  email: string;
  direccion: string;
  tipo_calefactor: string;
  modelo: string;
  numero_serie: string;
  origen_trabajo: string;
  tipo_trabajo: string;
  fecha_servico: string;
  monto_cobrado: string;
  exito: boolean;
  observaciones: string;
  aplica_descuento: boolean;
  tipo_descuento: string;
  porcentaje_descuento: string;
  induccion_cliente: boolean;
  cliente_conforme: boolean;
};

const EMPTY_ACTION_STATE: OperationalActionState = {};
const CLP = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  maximumFractionDigits: 0,
});

function localDateTimeValue() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

function inputDateTimeValue(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

export function MaintenanceForm({
  recordId = null,
  initialValues,
  initialPhotos = [],
}: {
  recordId?: string | null;
  initialValues?: MaintenanceFormValues;
  initialPhotos?: MaintenancePhotoView[];
}) {
  const router = useRouter();
  const editing = recordId !== null;
  const [state, setState] = useState<OperationalActionState>(EMPTY_ACTION_STATE);
  const [isSaving, setIsSaving] = useState(false);
  const [savedMaintenanceId, setSavedMaintenanceId] = useState<string | null>(null);
  const [pendingPhotos, setPendingPhotos] = useState<PreparedMaintenancePhoto[]>([]);
  const [savedPhotos, setSavedPhotos] = useState(initialPhotos);
  const [uploadedPhotoCount, setUploadedPhotoCount] = useState(0);
  const [uploadPhotoTotal, setUploadPhotoTotal] = useState(0);
  const pending = isSaving || savedMaintenanceId !== null;
  const [dateValue, setDateValue] = useState("");
  const [discountEnabled, setDiscountEnabled] = useState(
    initialValues?.aplica_descuento ?? false,
  );
  const [baseAmount, setBaseAmount] = useState(
    initialValues?.monto_cobrado ?? "",
  );
  const [discountPercentage, setDiscountPercentage] = useState(
    initialValues?.porcentaje_descuento ?? "",
  );
  const percentage = discountEnabled
    ? Math.min(100, Math.max(0, Number(discountPercentage) || 0))
    : 0;
  const finalAmount = Math.round(
    Math.max(0, Number(baseAmount) || 0) * (1 - percentage / 100),
  );

  useEffect(() => {
    if (editing && initialValues?.fecha_servico) {
      setDateValue(inputDateTimeValue(initialValues.fecha_servico));
    } else if (!editing) {
      setDateValue(localDateTimeValue());
    }
  }, [editing, initialValues?.fecha_servico]);

  async function uploadSelectedPhotos(
    maintenanceId: string,
    photosToUpload: PreparedMaintenancePhoto[],
  ) {
    const supabase = createClient();
    const dateFolder = new Date().toISOString().slice(0, 7);
    setUploadedPhotoCount(0);
    setUploadPhotoTotal(photosToUpload.length);

    for (const [index, photo] of photosToUpload.entries()) {
      const extension =
        photo.file.type === "image/webp"
          ? "webp"
          : photo.file.type === "image/png"
            ? "png"
            : "jpg";
      const storagePath = `${maintenanceId}/${dateFolder}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from("mantenciones-fotos")
        .upload(storagePath, photo.file, {
          cacheControl: "300",
          contentType: photo.file.type,
          upsert: false,
        });

      if (uploadError) {
        return `No se pudo subir «${photo.file.name}»: ${uploadError.message}`;
      }

      const { data: savedPhoto, error: insertError } = await supabase
        .from("mantencion_fotos")
        .insert({
          mantencion_id: maintenanceId,
          storage_path: storagePath,
          original_name: photo.file.name.slice(0, 255),
          mime_type: photo.file.type,
          size_bytes: photo.file.size,
        })
        .select("id, original_name, size_bytes, creado_en")
        .single();

      if (insertError) {
        const { error: cleanupError } = await supabase.storage
          .from("mantenciones-fotos")
          .remove([storagePath]);
        return cleanupError
          ? `La foto no se pudo vincular (${insertError.message}) y tampoco se pudo limpiar el archivo temporal (${cleanupError.message}).`
          : `No se pudo guardar la referencia de «${photo.file.name}»: ${insertError.message}`;
      }

      const { data: signedPhoto } = await supabase.storage
        .from("mantenciones-fotos")
        .createSignedUrl(storagePath, 3600);
      setSavedPhotos((current) => [
        ...current,
        {
          id: savedPhoto.id,
          originalName: savedPhoto.original_name,
          sizeBytes: Number(savedPhoto.size_bytes),
          createdAt: savedPhoto.creado_en,
          signedUrl: signedPhoto?.signedUrl ?? "",
        },
      ]);
      setPendingPhotos((current) =>
        current.filter((pendingPhoto) => pendingPhoto.id !== photo.id),
      );
      setUploadedPhotoCount(index + 1);
    }

    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) {
      return;
    }

    const formData = new FormData(event.currentTarget);
    setIsSaving(true);
    setState(EMPTY_ACTION_STATE);
    try {
      const result = await saveMaintenanceRecord(
        recordId,
        state,
        formData,
      );
      if (result.error || !result.recordId) {
        setState({
          error: result.error ?? "No se recibió el identificador de la mantención guardada.",
        });
        return;
      }

      if (pendingPhotos.length > 0) {
        setSavedMaintenanceId(result.recordId);
        const uploadError = await uploadSelectedPhotos(
          result.recordId,
          pendingPhotos,
        );
        if (uploadError) {
          setState({
            success: "La mantención se guardó correctamente.",
            error: `${uploadError} Puedes reintentar las fotos sin duplicar la mantención.`,
          });
          return;
        }
      }

      router.push("/mantenciones");
    } catch (saveError) {
      setState({
        error:
          saveError instanceof Error
            ? saveError.message
            : "No se pudo guardar la mantención.",
      });
    } finally {
      setIsSaving(false);
    }
  }

  async function retryPhotoUpload() {
    if (!savedMaintenanceId || isSaving) {
      return;
    }
    setIsSaving(true);
    setState(EMPTY_ACTION_STATE);
    try {
      const uploadError = await uploadSelectedPhotos(
        savedMaintenanceId,
        pendingPhotos,
      );
      if (uploadError) {
        setState({ error: uploadError });
        return;
      }
      router.push("/mantenciones");
    } catch (uploadError) {
      setState({
        error:
          uploadError instanceof Error
            ? uploadError.message
            : "No se pudieron subir las fotos.",
      });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form className="form-card" onSubmit={(event) => void handleSubmit(event)}>
      <section className="form-section" aria-labelledby="customer-heading">
        <div className="section-heading">
          <span className="section-number" aria-hidden="true">
            01
          </span>
          <div>
            <h2 id="customer-heading">Datos del cliente</h2>
            <p>Si el RUT ya está registrado, se reutilizará su cliente.</p>
          </div>
        </div>
        <div className="fields">
          <div className="field">
            <label htmlFor="nombre">Nombre completo</label>
            <input
              id="nombre"
              name="nombre"
              type="text"
              autoComplete="name"
              maxLength={160}
              placeholder="Ej: María González"
              required
              defaultValue={initialValues?.nombre ?? ""}
              disabled={pending}
            />
          </div>
          <div className="field">
            <label htmlFor="rut">RUT</label>
            <input
              id="rut"
              name="rut"
              type="text"
              autoComplete="off"
              maxLength={20}
              placeholder="Ej: 12.345.678-9"
              required
              defaultValue={initialValues?.rut ?? ""}
              disabled={pending}
            />
          </div>
          <div className="field">
            <label htmlFor="telefono">Teléfono</label>
            <input
              id="telefono"
              name="telefono"
              type="tel"
              autoComplete="tel"
              maxLength={40}
              placeholder="+56 9 1234 5678"
              required
              defaultValue={initialValues?.telefono ?? ""}
              disabled={pending}
            />
          </div>
          <div className="field">
            <label htmlFor="email">
              Correo electrónico <span className="optional">(opcional)</span>
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              placeholder="cliente@correo.cl"
              defaultValue={initialValues?.email ?? ""}
              disabled={pending}
            />
          </div>
          <div className="field field--full">
            <label htmlFor="direccion">Dirección del servicio</label>
            <input
              id="direccion"
              name="direccion"
              type="text"
              autoComplete="street-address"
              maxLength={240}
              placeholder="Calle, número, comuna"
              required
              defaultValue={initialValues?.direccion ?? ""}
              disabled={pending}
            />
          </div>
        </div>
      </section>

      <section className="form-section" aria-labelledby="equipment-heading">
        <div className="section-heading">
          <span className="section-number" aria-hidden="true">
            02
          </span>
          <div>
            <h2 id="equipment-heading">Equipo</h2>
            <p>Identifica el calefactor asociado a este trabajo.</p>
          </div>
        </div>
        <div className="fields">
          <div className="field">
            <label htmlFor="tipo_calefactor">Tipo de calefactor</label>
            <select
              id="tipo_calefactor"
              name="tipo_calefactor"
              required
              defaultValue={initialValues?.tipo_calefactor ?? ""}
              disabled={pending}
            >
              <option value="">Selecciona el tipo de calefactor</option>
              <option value="Leña">Leña</option>
              <option value="Pellet">Pellet</option>
              <option value="Otro">Otro</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="modelo">Modelo</label>
            <input
              id="modelo"
              name="modelo"
              type="text"
              maxLength={120}
              placeholder="Ej: Eco 360"
              required
              defaultValue={initialValues?.modelo ?? ""}
              disabled={pending}
            />
          </div>
          <div className="field field--full">
            <label htmlFor="numero_serie">
              Número de serie <span className="optional">(opcional)</span>
            </label>
            <input
              id="numero_serie"
              name="numero_serie"
              type="text"
              maxLength={120}
              placeholder="Ingresa el número que aparece en el equipo"
              defaultValue={initialValues?.numero_serie ?? ""}
              disabled={pending}
            />
          </div>
        </div>
      </section>

      <section className="form-section" aria-labelledby="job-heading">
        <div className="section-heading">
          <span className="section-number" aria-hidden="true">
            03
          </span>
          <div>
            <h2 id="job-heading">Trabajo realizado</h2>
            <p>Completa el origen, resultado, cobro y observaciones.</p>
          </div>
        </div>
        <div className="fields">
          <div className="field">
            <label htmlFor="origen_trabajo">Origen del trabajo</label>
            <select
              id="origen_trabajo"
              name="origen_trabajo"
              required
              defaultValue={initialValues?.origen_trabajo ?? ""}
              disabled={pending}
            >
              <option value="">Selecciona el origen</option>
              <option value="Particular">Particular</option>
              <option value="Bosca">Bosca</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="tipo_trabajo">Tipo de trabajo</label>
            <input
              id="tipo_trabajo"
              name="tipo_trabajo"
              type="text"
              maxLength={160}
              placeholder="Ej: Mantención preventiva"
              required
              defaultValue={initialValues?.tipo_trabajo ?? ""}
              disabled={pending}
            />
          </div>
          <div className="field">
            <label htmlFor="fecha_servico">Fecha del servicio</label>
            <input
              id="fecha_servico"
              name="fecha_servico"
              type="datetime-local"
              required
              value={dateValue}
              onChange={(event) => setDateValue(event.target.value)}
              disabled={pending}
            />
            <small className="field-hint">
              Selecciona la fecha y hora en que se realizó el servicio.
            </small>
          </div>
          <div className="field">
            <label htmlFor="monto_cobrado">Monto cobrado (CLP)</label>
            <input
              id="monto_cobrado"
              name="monto_cobrado"
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              placeholder="Ej: 85000"
              required
              value={baseAmount}
              onChange={(event) => setBaseAmount(event.target.value)}
              disabled={pending}
            />
          </div>
          <div className="field field--full">
            <label className="check-card" htmlFor="exito">
              <input
                id="exito"
                name="exito"
                type="checkbox"
                defaultChecked={initialValues?.exito ?? false}
                disabled={pending}
              />
              <span>El trabajo se completó con éxito</span>
            </label>
          </div>
          <div className="field field--full">
            <label htmlFor="observaciones">
              Observaciones <span className="optional">(opcional)</span>
            </label>
            <textarea
              id="observaciones"
              name="observaciones"
              maxLength={3000}
              placeholder="Describe el trabajo, repuestos o recomendaciones..."
              defaultValue={initialValues?.observaciones ?? ""}
              disabled={pending}
            />
          </div>
        </div>
      </section>

      <section className="form-section" aria-labelledby="discount-heading">
        <div className="section-heading">
          <span className="section-number" aria-hidden="true">
            04
          </span>
          <div>
            <h2 id="discount-heading">Descuento y cierre</h2>
            <p>El monto final se calcula automáticamente.</p>
          </div>
        </div>
        <div className="fields">
          <div className="field field--full">
            <label className="check-card" htmlFor="aplica_descuento">
              <input
                id="aplica_descuento"
                name="aplica_descuento"
                type="checkbox"
                checked={discountEnabled}
                onChange={(event) => setDiscountEnabled(event.target.checked)}
                disabled={pending}
              />
              <span>Aplicar descuento</span>
            </label>
          </div>
          <div className="field">
            <label htmlFor="tipo_descuento">Tipo de descuento</label>
            <input
              id="tipo_descuento"
              name="tipo_descuento"
              type="text"
              maxLength={120}
              placeholder="Ej: Convenio"
              required={discountEnabled}
              defaultValue={initialValues?.tipo_descuento ?? ""}
              disabled={!discountEnabled || pending}
            />
          </div>
          <div className="field">
            <label htmlFor="porcentaje_descuento">Descuento (%)</label>
            <input
              id="porcentaje_descuento"
              name="porcentaje_descuento"
              type="number"
              min="0"
              max="100"
              step="0.01"
              inputMode="decimal"
              placeholder="Ej: 10"
              required={discountEnabled}
              value={discountPercentage}
              onChange={(event) => setDiscountPercentage(event.target.value)}
              disabled={!discountEnabled || pending}
            />
          </div>
          <div className="field field--full">
            <span className="field-label">Monto final</span>
            <div className="amount-preview">
              <span>Total a cobrar</span>
              <output
                id="monto_final_display"
                htmlFor="monto_cobrado porcentaje_descuento"
              >
                {CLP.format(finalAmount)}
              </output>
            </div>
          </div>
          <div className="field field--full">
            <div className="checks">
              <label className="check-card" htmlFor="induccion_cliente">
                <input
                  id="induccion_cliente"
                  name="induccion_cliente"
                  type="checkbox"
                  defaultChecked={initialValues?.induccion_cliente ?? false}
                  disabled={pending}
                />
                <span>Se realizó inducción al cliente</span>
              </label>
              <label className="check-card" htmlFor="cliente_conforme">
                <input
                  id="cliente_conforme"
                  name="cliente_conforme"
                  type="checkbox"
                  defaultChecked={initialValues?.cliente_conforme ?? false}
                  disabled={pending}
                />
                <span>Cliente conforme con el trabajo</span>
              </label>
            </div>
          </div>
        </div>
      </section>

      <section className="form-section" aria-labelledby="photos-heading">
        <div className="section-heading">
          <span className="section-number" aria-hidden="true">
            05
          </span>
          <div>
            <h2 id="photos-heading">Fotografías del trabajo</h2>
            <p>
              Adjunta imágenes de la instalación, el calefactor y los detalles
              técnicos.
            </p>
          </div>
        </div>
        <MaintenancePhotoGallery
          photos={savedPhotos}
          pendingPhotos={pendingPhotos}
          onPendingPhotosChange={setPendingPhotos}
          onPhotoHidden={(photoId) =>
            setSavedPhotos((current) =>
              current.filter((photo) => photo.id !== photoId),
            )
          }
          disabled={pending}
        />
        {isSaving && savedMaintenanceId ? (
          <p className="photo-status" role="status">
            Subiendo fotografías: {uploadedPhotoCount} de {uploadPhotoTotal}…
          </p>
        ) : null}
        {savedMaintenanceId && pendingPhotos.length > 0 ? (
          <div className="maintenance-photo-retry">
            <p className="field-hint">
              La mantención ya está guardada. Reintenta la subida de las fotos
              pendientes para finalizar.
            </p>
            <button
              className="submit-button"
              type="button"
              disabled={isSaving}
              onClick={() => void retryPhotoUpload()}
            >
              {isSaving ? "Subiendo fotos..." : "Reintentar subida de fotos"}
            </button>
          </div>
        ) : null}
      </section>

      {editing ? (
        <section className="form-section">
          <div className="section-heading">
            <span className="section-number" aria-hidden="true">
              06
            </span>
            <div>
              <h2>Auditoría</h2>
              <p>Indica por qué se modifica esta mantención.</p>
            </div>
          </div>
          <div className="field">
            <label htmlFor="motivo_modificacion">Motivo de modificación</label>
            <textarea
              id="motivo_modificacion"
              name="motivo_modificacion"
              placeholder="Ej: Corrección del monto según comprobante actualizado"
              required
              maxLength={1000}
              disabled={pending}
            />
          </div>
        </section>
      ) : null}

      {state.error ? (
        <p className="form-error form-error--contained" role="alert">
          {state.error}
        </p>
      ) : null}

      <footer className="form-footer">
        <p className="privacy-note">
          Los datos del cliente, equipo y servicio se guardarán en Supabase.
        </p>
        <button className="submit-button" type="submit" disabled={pending}>
          {pending
            ? savedMaintenanceId
              ? "Mantención guardada"
              : "Guardando..."
            : editing
              ? "Guardar cambios"
              : "Guardar mantención"}
        </button>
      </footer>
    </form>
  );
}

export function MaintenanceFormShell({
  editing,
  children,
}: {
  editing: boolean;
  children: React.ReactNode;
}) {
  return (
    <main className="page">
      <header className="topbar internal-topbar">
        <div className="brand-block">
          <span className="brand-logo-frame">
            <Image
              className="brand-logo"
              src="/logo-lipenm.png"
              alt=""
              width={500}
              height={500}
              priority
            />
          </span>
          <div>
            <p className="brand-name">Lipenm SpA</p>
            <p className="brand-caption">Mantenciones</p>
          </div>
        </div>
        <Link className="back-link" href="/mantenciones">
          <span aria-hidden="true">←</span> Volver a Mantenciones
        </Link>
      </header>
      <section className="intro" aria-labelledby="maintenance-title">
        <p className="eyebrow">Módulo de terreno</p>
        <h1 id="maintenance-title">
          {editing ? "Modificar mantención" : "Registro de mantención"}
        </h1>
        <p className="intro-copy">
          {editing
            ? "Actualiza el servicio y registra el motivo del cambio."
            : "Registra los datos del cliente, su equipo y el trabajo realizado."}
        </p>
      </section>
      {children}
    </main>
  );
}
