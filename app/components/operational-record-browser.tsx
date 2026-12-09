"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useMemo, useState } from "react";
import { AppNavigation } from "@/app/components/app-navigation";
import { MaintenancePhotoGallery } from "@/app/components/maintenance-photo-gallery";
import { getMaintenancePhotos } from "@/app/lib/maintenance-photo-actions";
import type { MaintenancePhotoView } from "@/app/lib/maintenance-photo-types";
import {
  getTableColumns,
  moduleDescriptions,
  moduleLabels,
  type CashEntity,
  type OperationalModule,
  type OperationalRecord,
} from "@/app/lib/operational-modules";
import {
  hideOperationalRecord,
  type OperationalActionState,
} from "@/app/lib/operational-actions";

const EMPTY_ACTION_STATE: OperationalActionState = {};
const CLP = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  maximumFractionDigits: 0,
});

function getPathValue(record: OperationalRecord, path: string): unknown {
  let value: unknown = record;
  for (const part of path.split(".")) {
    if (Array.isArray(value)) {
      value = value[0];
    }
    if (value === null || typeof value !== "object") {
      return null;
    }
    value = (value as Record<string, unknown>)[part];
  }
  if (Array.isArray(value)) {
    return value[0];
  }
  return value;
}

function formatCell(key: string, value: unknown) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }
  if (typeof value === "boolean") {
    return value ? "Sí" : "No";
  }
  if (
    ["monto", "monto_final", "saldo_actual", "meta_mensual"].includes(key)
  ) {
    const amount = Number(value);
    return Number.isFinite(amount) ? CLP.format(amount) : String(value);
  }

  const labels: Record<string, string> = {
    aporte_inicial: "Aporte inicial",
    combustible_transporte: "Combustible y transporte",
    en_reparacion: "En reparación",
    en_terreno: "En terreno",
    herramientas_compra: "Compra de herramientas",
    insumos_repuestos: "Insumos y repuestos",
    liquidacion_subcontrato: "Liquidación de subcontrato",
    servicios_basicos: "Servicios básicos",
    sin_documento: "Sin documento",
  };
  if (typeof value === "string" && labels[value]) {
    return labels[value];
  }
  if (typeof value === "string" && (key.includes("fecha") || key === "fecha")) {
    const date = new Date(
      /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value,
    );
    if (!Number.isNaN(date.getTime())) {
      return new Intl.DateTimeFormat("es-CL", {
        dateStyle: "medium",
        ...(value.includes("T") ? { timeStyle: "short" as const } : {}),
      }).format(date);
    }
  }
  return String(value);
}

function getRecordTimestamp(record: OperationalRecord) {
  const value =
    record.creado_en ??
    record.created_at ??
    record.fecha_servico ??
    record.fecha_servicio ??
    record.fecha;
  if (typeof value !== "string" && typeof value !== "number") {
    return Number.NaN;
  }
  return new Date(value).getTime();
}

function RecordsTable({
  records,
  module,
  entity,
  selectedId,
  onSelect,
}: {
  records: OperationalRecord[];
  module: OperationalModule;
  entity: CashEntity | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const columns = getTableColumns(module, entity);
  const primaryColumn = columns[0];

  return (
    <>
      <div className="table-scroll records-desktop">
        <table className="records-table">
          <thead>
            <tr>
              <th scope="col">Seleccionar</th>
              {columns.map((column) => (
                <th scope="col" key={column.key}>
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {records.length === 0 ? (
              <tr>
                <td className="table-empty" colSpan={columns.length + 1}>
                  No hay registros para mostrar.
                </td>
              </tr>
            ) : (
              records.map((record) => (
                <tr
                  className={selectedId === record.id ? "record-row--selected" : ""}
                  key={record.id}
                >
                  <td>
                    <input
                      aria-label={`Seleccionar registro ${record.id}`}
                      checked={selectedId === record.id}
                      name="selected-record-desktop"
                      onChange={() => onSelect(record.id)}
                      type="radio"
                      value={record.id}
                    />
                  </td>
                  {columns.map((column) => (
                    <td key={column.key}>
                      {formatCell(column.key, getPathValue(record, column.key))}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div aria-label="Registros adaptados para celular" className="records-mobile">
        {records.length === 0 ? (
          <p className="records-mobile-empty">No hay registros para mostrar.</p>
        ) : (
          records.map((record) => (
            <article
              className={
                selectedId === record.id
                  ? "record-card record-card--selected"
                  : "record-card"
              }
              key={record.id}
            >
              <div className="record-card-heading">
                <div className="record-card-title">
                  <p>{primaryColumn?.label ?? "Registro"}</p>
                  <h2>
                    {primaryColumn
                      ? formatCell(
                          primaryColumn.key,
                          getPathValue(record, primaryColumn.key),
                        )
                      : record.id}
                  </h2>
                </div>
                <label className="record-card-select">
                  <input
                    aria-label={`Seleccionar registro ${record.id}`}
                    checked={selectedId === record.id}
                    name="selected-record-mobile"
                    onChange={() => onSelect(record.id)}
                    type="radio"
                    value={record.id}
                  />
                  <span>Seleccionar</span>
                </label>
              </div>
              {columns.length > 1 ? (
                <dl className="record-card-fields">
                  {columns.slice(1).map((column) => (
                    <div className="record-card-field" key={column.key}>
                      <dt>{column.label}</dt>
                      <dd>
                        {formatCell(
                          column.key,
                          getPathValue(record, column.key),
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </article>
          ))
        )}
      </div>
    </>
  );
}

export function OperationalRecordBrowser({
  module,
  records = [],
  accounts = [],
  movements = [],
  initialCashEntity = "movimiento",
  errors = [],
}: {
  module: OperationalModule;
  records?: OperationalRecord[];
  accounts?: OperationalRecord[];
  movements?: OperationalRecord[];
  initialCashEntity?: CashEntity;
  errors?: string[];
}) {
  const router = useRouter();
  const [entity, setEntity] = useState<CashEntity>(initialCashEntity);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [maintenancePhotos, setMaintenancePhotos] = useState<MaintenancePhotoView[]>([]);
  const [photosLoading, setPhotosLoading] = useState(false);
  const [photosError, setPhotosError] = useState("");
  const currentEntity = module === "caja" ? entity : null;
  const currentRecords =
    module === "caja"
      ? entity === "cuenta"
        ? accounts
        : movements
      : records;
  const selectedRecord =
    currentRecords.find((record) => record.id === selectedId) ?? null;
  const selectedMaintenanceId =
    module === "mantenciones" ? selectedRecord?.id ?? null : null;
  const selectedRecordIsOld = selectedRecord
    ? !Number.isFinite(getRecordTimestamp(selectedRecord)) ||
      Date.now() - getRecordTimestamp(selectedRecord) >=
        3 * 24 * 60 * 60 * 1000
    : false;
  const hideAction = useMemo(
    () => hideOperationalRecord.bind(null, module, currentEntity),
    [module, currentEntity],
  );
  const [deleteState, deleteFormAction, deletePending] = useActionState(
    hideAction,
    EMPTY_ACTION_STATE,
  );
  const addHref =
    module === "caja"
      ? `/${module}/agregar?tipo=${entity}`
      : `/${module}/agregar`;

  useEffect(() => {
    if (!selectedMaintenanceId) {
      setMaintenancePhotos([]);
      setPhotosError("");
      setPhotosLoading(false);
      return;
    }

    let active = true;
    setPhotosLoading(true);
    setPhotosError("");
    getMaintenancePhotos(selectedMaintenanceId)
      .then((result) => {
        if (!active) {
          return;
        }
        setMaintenancePhotos(result.photos);
        setPhotosError(result.error ?? "");
      })
      .catch((error: unknown) => {
        if (active) {
          setPhotosError(
            error instanceof Error
              ? error.message
              : "No se pudieron cargar las fotografías de la mantención.",
          );
        }
      })
      .finally(() => {
        if (active) {
          setPhotosLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [selectedMaintenanceId]);

  function changeEntity(nextEntity: CashEntity) {
    setEntity(nextEntity);
    setSelectedId(null);
    setConfirmingDelete(false);
  }

  function modifySelected() {
    if (!selectedRecord) {
      return;
    }
    const kind = module === "caja" ? `?tipo=${entity}` : "";
    router.push(`/${module}/${selectedRecord.id}/modificar${kind}`);
  }

  return (
    <main className="page dashboard-page">
      <AppNavigation caption={moduleLabels[module]} />

      <section className="intro" aria-labelledby="module-title">
        <p className="eyebrow">Administración</p>
        <h1 id="module-title">{moduleLabels[module]}</h1>
        <p className="intro-copy">{moduleDescriptions[module]}</p>
      </section>

      {errors.map((error) => (
        <p className="data-warning" role="alert" key={error}>
          No se pudo cargar una tabla de este módulo: {error}
        </p>
      ))}

      {deleteState.success ? (
        <p className="status status--success" role="status">
          {deleteState.success}
        </p>
      ) : null}

      {module === "caja" ? (
        <div className="record-tabs" role="tablist" aria-label="Tipo de registro">
          <button
            aria-selected={entity === "cuenta"}
            aria-controls="caja-record-panel"
            className={entity === "cuenta" ? "record-tab record-tab--active" : "record-tab"}
            onClick={() => changeEntity("cuenta")}
            role="tab"
            type="button"
          >
            Cuentas
          </button>
          <button
            aria-selected={entity === "movimiento"}
            aria-controls="caja-record-panel"
            className={
              entity === "movimiento"
                ? "record-tab record-tab--active"
                : "record-tab"
            }
            onClick={() => changeEntity("movimiento")}
            role="tab"
            type="button"
          >
            Movimientos
          </button>
        </div>
      ) : null}

      <section
        className="panel"
        aria-label={`Registros de ${moduleLabels[module]}`}
        id={module === "caja" ? "caja-record-panel" : undefined}
        role={module === "caja" ? "tabpanel" : undefined}
        tabIndex={module === "caja" ? 0 : undefined}
      >
        <div className="record-actions">
          <Link className="submit-button toolbar-button" href={addHref}>
            Agregar
          </Link>
          <button
            className="toolbar-button toolbar-button--secondary"
            disabled={!selectedRecord}
            onClick={modifySelected}
            type="button"
          >
            Modificar
          </button>
          <button
            className="toolbar-button toolbar-button--danger"
            disabled={!selectedRecord}
            onClick={() => setConfirmingDelete(true)}
            type="button"
          >
            Eliminar
          </button>
        </div>

        <p className="mobile-table-notice">
          En pantallas de celular los registros se muestran adaptados para
          facilitar su lectura.
        </p>

        <RecordsTable
          records={currentRecords}
          module={module}
          entity={currentEntity}
          selectedId={selectedId}
          onSelect={(id) => {
            setSelectedId(id);
            setConfirmingDelete(false);
          }}
        />
      </section>

      {selectedMaintenanceId ? (
        <section className="panel maintenance-photo-browser" aria-labelledby="selected-photos-heading">
          <header className="panel-heading">
            <div>
              <h2 id="selected-photos-heading">Fotografías de la mantención</h2>
              <p>Selecciona otra mantención para consultar sus imágenes.</p>
            </div>
          </header>
          <div className="panel-body">
            {photosLoading ? (
              <p className="photo-status" role="status">Cargando fotografías…</p>
            ) : photosError ? (
              <p className="data-warning" role="alert">{photosError}</p>
            ) : (
              <MaintenancePhotoGallery photos={maintenancePhotos} />
            )}
          </div>
        </section>
      ) : null}

      {confirmingDelete && selectedRecord ? (
        <form className="delete-confirmation" action={deleteFormAction}>
          <input type="hidden" name="record_id" value={selectedRecord.id} />
          <h2>Confirmar ocultamiento</h2>
          <p>
            El registro se ocultará de la tabla y no se eliminará físicamente.
            {selectedRecordIsOld
              ? " Por su antigüedad, debes indicar un motivo."
              : " El motivo es opcional para registros con menos de 3 días."}
          </p>
          <div className="field">
            <label htmlFor="motivo_eliminacion">Motivo de eliminación</label>
            <textarea
              id="motivo_eliminacion"
              name="motivo_eliminacion"
              placeholder="Ej: Registro duplicado, error de digitación o solicitud del cliente"
              required={selectedRecordIsOld}
              maxLength={1000}
            />
          </div>
          {deleteState.error ? (
            <p className="form-error" role="alert">
              {deleteState.error}
            </p>
          ) : null}
          <div className="record-actions">
            <button
              className="toolbar-button toolbar-button--danger"
              disabled={deletePending}
              type="submit"
            >
              {deletePending ? "Ocultando..." : "Confirmar"}
            </button>
            <button
              className="toolbar-button toolbar-button--secondary"
              disabled={deletePending}
              onClick={() => setConfirmingDelete(false)}
              type="button"
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : null}
    </main>
  );
}
