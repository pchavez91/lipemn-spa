"use client";

import Image from "next/image";
import Link from "next/link";
import { useActionState, useMemo } from "react";
import {
  getFormFields,
  moduleLabels,
  type CashEntity,
  type OperationalModule,
  type OperationalRecord,
  type SelectOption,
} from "@/app/lib/operational-modules";
import {
  saveOperationalRecord,
  type OperationalActionState,
} from "@/app/lib/operational-actions";

const EMPTY_ACTION_STATE: OperationalActionState = {};

function getDefaultValue(
  fieldName: string,
  kind: string,
  record: OperationalRecord | null,
  fallback?: string,
) {
  const value = record?.[fieldName];
  if (value === null || value === undefined) {
    return fallback ?? "";
  }
  if (kind === "date" && typeof value === "string") {
    return value.slice(0, 10);
  }
  return String(value);
}

export function OperationalForm({
  module,
  entity,
  recordId,
  record,
  options = {},
  optionErrors = [],
}: {
  module: OperationalModule;
  entity: CashEntity | null;
  recordId: string | null;
  record: OperationalRecord | null;
  options?: Partial<Record<"accounts" | "maintenance", SelectOption[]>>;
  optionErrors?: string[];
}) {
  const editing = recordId !== null;
  const fields = getFormFields(module, entity, editing);
  const action = useMemo(
    () => saveOperationalRecord.bind(null, module, entity, recordId),
    [module, entity, recordId],
  );
  const [state, formAction, pending] = useActionState(
    action,
    EMPTY_ACTION_STATE,
  );
  const label =
    module === "caja" && entity === "cuenta"
      ? "cuenta"
      : module === "caja"
        ? "movimiento"
        : moduleLabels[module].toLocaleLowerCase("es-CL");

  return (
    <form className="form-card" action={formAction}>
      {optionErrors.map((error) => (
        <p className="data-warning" role="alert" key={error}>
          No se pudieron cargar todas las opciones relacionadas: {error}
        </p>
      ))}
      <section className="form-section">
        <div className="section-heading">
          <span className="section-number" aria-hidden="true">
            01
          </span>
          <div>
            <h2>{editing ? "Datos del registro" : "Nuevo registro"}</h2>
            <p>
              Completa los campos para {editing ? "actualizar" : "registrar"}{" "}
              {label}.
            </p>
          </div>
        </div>

        <div className="fields">
          {fields.map((field) => {
            const fieldOptions =
              field.optionSource === "accounts"
                ? (options.accounts ?? [])
                : field.optionSource === "maintenance"
                  ? (options.maintenance ?? [])
                  : (field.options ?? []);
            const value = getDefaultValue(
              field.name,
              field.kind,
              record,
              field.defaultValue,
            );

            if (field.kind === "checkbox") {
              return (
                <div className="field field--full" key={field.name}>
                  <label className="check-card" htmlFor={field.name}>
                    <input
                      id={field.name}
                      name={field.name}
                      type="checkbox"
                      defaultChecked={Boolean(record?.[field.name])}
                      disabled={pending}
                    />
                    <span>{field.label}</span>
                  </label>
                  <small className="field-hint">{field.placeholder}</small>
                </div>
              );
            }

            return (
              <div
                className={
                  field.kind === "textarea" ? "field field--full" : "field"
                }
                key={field.name}
              >
                <label htmlFor={field.name}>{field.label}</label>
                {field.kind === "select" ? (
                  <select
                    id={field.name}
                    name={field.name}
                    required={field.required}
                    defaultValue={value}
                    disabled={pending}
                  >
                    <option value="">{field.placeholder}</option>
                    {fieldOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                ) : field.kind === "textarea" ? (
                  <textarea
                    id={field.name}
                    name={field.name}
                    placeholder={field.placeholder}
                    maxLength={field.maxLength}
                    defaultValue={value}
                    disabled={pending}
                  />
                ) : (
                  <input
                    id={field.name}
                    name={field.name}
                    type={field.kind}
                    placeholder={field.placeholder}
                    required={field.required}
                    min={field.min}
                    max={field.max}
                    step={field.step}
                    maxLength={field.maxLength}
                    defaultValue={value}
                    disabled={pending}
                  />
                )}
                {field.kind === "date" ? (
                  <small className="field-hint">
                    Formato de fecha: día, mes y año.
                  </small>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      {editing ? (
        <section className="form-section">
          <div className="section-heading">
            <span className="section-number" aria-hidden="true">
              02
            </span>
            <div>
              <h2>Auditoría</h2>
              <p>Indica por qué se modifica este registro.</p>
            </div>
          </div>
          <div className="field">
            <label htmlFor="motivo_modificacion">Motivo de modificación</label>
            <textarea
              id="motivo_modificacion"
              name="motivo_modificacion"
              placeholder="Ej: Corrección de monto según comprobante actualizado"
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
          {module === "caja" && entity === "cuenta"
            ? "El saldo se deriva de los movimientos asociados; usa un aporte inicial para registrar un saldo de apertura."
            : module === "caja" && entity === "movimiento"
              ? "Ingresos y aportes suman; los egresos restan. Un ajuste reemplaza el saldo de la cuenta por el monto ingresado."
            : "El registro se guarda en Supabase y queda sujeto a la auditoría del módulo."}
        </p>
        <button className="submit-button" type="submit" disabled={pending}>
          {pending ? "Guardando..." : editing ? "Guardar cambios" : "Guardar"}
        </button>
      </footer>
    </form>
  );
}

export function OperationalFormShell({
  module,
  entity,
  editing,
  children,
}: {
  module: OperationalModule;
  entity: CashEntity | null;
  editing: boolean;
  children: React.ReactNode;
}) {
  const sectionName =
    module === "caja" && entity === "cuenta"
      ? "cuenta"
      : module === "caja"
        ? "movimiento"
        : moduleLabels[module].toLocaleLowerCase("es-CL");
  const backHref =
    module === "caja" ? `/${module}?tipo=${entity}` : `/${module}`;
  const topbarClassName =
    module === "caja" && entity === "movimiento" && !editing
        ? "topbar internal-topbar internal-topbar--cash-movement"
        : "topbar internal-topbar";

  return (
    <main className="page">
        <header className={topbarClassName}>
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
            <p className="brand-caption">{moduleLabels[module]}</p>
          </div>
        </div>
        <Link className="back-link" href={backHref}>
          <span aria-hidden="true">←</span> Volver a {moduleLabels[module]}
        </Link>
      </header>

      <section className="intro" aria-labelledby="form-title">
        <p className="eyebrow">{moduleLabels[module]}</p>
        <h1 id="form-title">
          {editing ? "Modificar" : "Registro de"} {sectionName}
        </h1>
        <p className="intro-copy">
          Completa los datos y vuelve al listado cuando termines.
        </p>
      </section>
      {children}
    </main>
  );
}
