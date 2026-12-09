"use client";

import { useEffect, useRef, useState } from "react";
import {
  hideMaintenancePhoto,
} from "@/app/lib/maintenance-photo-actions";
import type {
  MaintenancePhotoView,
  PreparedMaintenancePhoto,
} from "@/app/lib/maintenance-photo-types";
import { compressImage } from "@/utils/images/compress-image";

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type Props = {
  photos: MaintenancePhotoView[];
  pendingPhotos?: PreparedMaintenancePhoto[];
  onPendingPhotosChange?: (photos: PreparedMaintenancePhoto[]) => void;
  onPhotoHidden?: (photoId: string) => void;
  disabled?: boolean;
};

export function MaintenancePhotoGallery({
  photos,
  pendingPhotos = [],
  onPendingPhotosChange,
  onPhotoHidden,
  disabled = false,
}: Props) {
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [hidingPhotoId, setHidingPhotoId] = useState<string | null>(null);
  const [hideReason, setHideReason] = useState("");
  const [hideError, setHideError] = useState("");
  const [hidePending, setHidePending] = useState(false);
  const previewUrls = useRef(new Map<string, string>());
  const editable = Boolean(onPendingPhotosChange);

  useEffect(() => {
    const activeIds = new Set(pendingPhotos.map((photo) => photo.id));
    for (const [id, url] of previewUrls.current) {
      if (!activeIds.has(id)) {
        URL.revokeObjectURL(url);
        previewUrls.current.delete(id);
      }
    }
  }, [pendingPhotos]);

  useEffect(
    () => () => {
      for (const url of previewUrls.current.values()) {
        URL.revokeObjectURL(url);
      }
      previewUrls.current.clear();
    },
    [],
  );

  async function addFiles(files: FileList | null) {
    if (!files || !onPendingPhotosChange) {
      return;
    }
    setError("");
    setProcessing(true);
    const prepared: PreparedMaintenancePhoto[] = [];

    try {
      for (const file of Array.from(files)) {
        const compressed = await compressImage(file);
        const id = crypto.randomUUID();
        const previewUrl = URL.createObjectURL(compressed.file);
        previewUrls.current.set(id, previewUrl);
        prepared.push({ id, ...compressed, previewUrl });
      }
      onPendingPhotosChange([...pendingPhotos, ...prepared]);
    } catch (processingError) {
      for (const photo of prepared) {
        URL.revokeObjectURL(photo.previewUrl);
        previewUrls.current.delete(photo.id);
      }
      setError(
        processingError instanceof Error
          ? processingError.message
          : "No se pudieron preparar las imágenes seleccionadas.",
      );
    } finally {
      setProcessing(false);
    }
  }

  function removePending(photo: PreparedMaintenancePhoto) {
    onPendingPhotosChange?.(
      pendingPhotos.filter((pendingPhoto) => pendingPhoto.id !== photo.id),
    );
  }

  async function confirmHidePhoto(photo: MaintenancePhotoView) {
    setHidePending(true);
    setHideError("");
    try {
      const result = await hideMaintenancePhoto(photo.id, hideReason);
      if (result.error) {
        setHideError(result.error);
        return;
      }
      onPhotoHidden?.(photo.id);
      setHidingPhotoId(null);
      setHideReason("");
    } catch (hideActionError) {
      setHideError(
        hideActionError instanceof Error
          ? hideActionError.message
          : "No se pudo ocultar la foto.",
      );
    } finally {
      setHidePending(false);
    }
  }

  return (
    <section className="maintenance-photos" aria-label="Fotografías de la mantención">
      {editable ? (
        <div className="field maintenance-photo-picker">
          <label htmlFor="maintenance-photos">
            Fotografías del trabajo
          </label>
          <input
            id="maintenance-photos"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            disabled={disabled || processing}
            onChange={(event) => {
              void addFiles(event.target.files);
              event.target.value = "";
            }}
          />
          <small className="field-hint">
            JPG, PNG o WebP. Las imágenes sobre 3 MB se optimizan antes de subir;
            máximo 8 MB por archivo.
          </small>
          {processing ? (
            <p className="photo-status" role="status">
              Optimizando imágenes…
            </p>
          ) : null}
          {error ? (
            <p className="form-error" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}

      {photos.length > 0 ? (
        <div className="maintenance-photo-grid">
          {photos.map((photo) => (
            <article className="maintenance-photo-card" key={photo.id}>
              <a
                className="maintenance-photo-image"
                href={photo.signedUrl}
                target="_blank"
                rel="noreferrer"
                aria-label={`Abrir fotografía ${photo.originalName}`}
              >
                <img src={photo.signedUrl} alt={photo.originalName} />
              </a>
              <div className="maintenance-photo-caption">
                <span title={photo.originalName}>{photo.originalName}</span>
                <small>{formatBytes(photo.sizeBytes)}</small>
              </div>
              {editable ? (
                hidingPhotoId === photo.id ? (
                  <div className="maintenance-photo-hide">
                    <label htmlFor={`photo-reason-${photo.id}`}>
                      Motivo para ocultar
                    </label>
                    <textarea
                      id={`photo-reason-${photo.id}`}
                      value={hideReason}
                      maxLength={1000}
                      required
                      disabled={hidePending}
                      onChange={(event) => setHideReason(event.target.value)}
                    />
                    {hideError ? (
                      <p className="form-error" role="alert">
                        {hideError}
                      </p>
                    ) : null}
                    <div className="maintenance-photo-actions">
                      <button
                        className="toolbar-button toolbar-button--danger"
                        type="button"
                        disabled={hidePending || !hideReason.trim()}
                        onClick={() => void confirmHidePhoto(photo)}
                      >
                        {hidePending ? "Guardando…" : "Confirmar"}
                      </button>
                      <button
                        className="toolbar-button toolbar-button--secondary"
                        type="button"
                        disabled={hidePending}
                        onClick={() => {
                          setHidingPhotoId(null);
                          setHideReason("");
                          setHideError("");
                        }}
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    className="maintenance-photo-hide-button"
                    type="button"
                    disabled={disabled}
                    onClick={() => setHidingPhotoId(photo.id)}
                  >
                    Ocultar foto
                  </button>
                )
              ) : null}
            </article>
          ))}
        </div>
      ) : null}

      {pendingPhotos.length > 0 ? (
        <div className="maintenance-photo-grid">
          {pendingPhotos.map((photo) => (
            <article className="maintenance-photo-card" key={photo.id}>
              <div className="maintenance-photo-image">
                <img src={photo.previewUrl} alt={`Vista previa de ${photo.file.name}`} />
              </div>
              <div className="maintenance-photo-caption">
                <span title={photo.file.name}>{photo.file.name}</span>
                <small>
                  {formatBytes(photo.originalSize)} → {formatBytes(photo.optimizedSize)}
                </small>
              </div>
              <button
                className="maintenance-photo-hide-button"
                type="button"
                disabled={disabled}
                onClick={() => removePending(photo)}
              >
                Quitar antes de subir
              </button>
            </article>
          ))}
        </div>
      ) : null}

      {photos.length === 0 && pendingPhotos.length === 0 && !editable ? (
        <p className="privacy-note">Esta mantención no tiene fotografías visibles.</p>
      ) : null}
    </section>
  );
}
