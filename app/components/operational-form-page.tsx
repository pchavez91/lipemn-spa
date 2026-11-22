import { notFound } from "next/navigation";
import {
  getOperationalTable,
  type CashEntity,
  type OperationalModule,
  type OperationalRecord,
  type SelectOption,
} from "@/app/lib/operational-modules";
import { getAuthenticatedSupabase } from "@/app/lib/operational-server";
import {
  MaintenanceForm,
  MaintenanceFormShell,
  type MaintenanceFormValues,
} from "./maintenance-form";
import { OperationalForm, OperationalFormShell } from "./operational-form";

function stringValue(value: unknown) {
  return value === null || value === undefined ? "" : String(value);
}

async function loadMaintenanceForm(
  supabase: Awaited<ReturnType<typeof getAuthenticatedSupabase>>,
  recordId: string | null,
) {
  if (!recordId) {
    return (
      <MaintenanceFormShell editing={false}>
        <MaintenanceForm />
      </MaintenanceFormShell>
    );
  }

  const { data: maintenance, error: maintenanceError } = await supabase
    .from("mantenciones")
    .select("*")
    .eq("id", recordId)
    .eq("oculto", false)
    .maybeSingle();
  if (maintenanceError) {
    throw new Error(`No se pudo consultar la mantención: ${maintenanceError.message}`);
  }
  if (!maintenance) {
    notFound();
  }

  const { data: equipment, error: equipmentError } = await supabase
    .from("equipos")
    .select("id, cliente_id, tipo_calefactor, modelo, numero_serie")
    .eq("id", maintenance.equipo_id)
    .maybeSingle();
  if (equipmentError) {
    throw new Error(`No se pudo consultar el equipo: ${equipmentError.message}`);
  }
  if (!equipment) {
    throw new Error("No se encontró el equipo asociado a esta mantención.");
  }

  const { data: customer, error: customerError } = await supabase
    .from("clientes")
    .select("id, nombre, rut, telefono, email, direccion")
    .eq("id", equipment.cliente_id)
    .maybeSingle();
  if (customerError) {
    throw new Error(`No se pudo consultar el cliente: ${customerError.message}`);
  }
  if (!customer) {
    throw new Error("No se encontró el cliente asociado a esta mantención.");
  }

  const initialValues: MaintenanceFormValues = {
    nombre: stringValue(customer.nombre),
    rut: stringValue(customer.rut),
    telefono: stringValue(customer.telefono),
    email: stringValue(customer.email),
    direccion: stringValue(customer.direccion),
    tipo_calefactor: stringValue(equipment.tipo_calefactor),
    modelo: stringValue(equipment.modelo),
    numero_serie: stringValue(equipment.numero_serie),
    origen_trabajo: stringValue(maintenance.origen_trabajo),
    tipo_trabajo: stringValue(maintenance.tipo_trabajo),
    fecha_servico: stringValue(maintenance.fecha_servico),
    monto_cobrado: stringValue(maintenance.monto_cobrado),
    exito: Boolean(maintenance.exito),
    observaciones: stringValue(maintenance.observaciones),
    aplica_descuento: Boolean(maintenance.aplica_descuento),
    tipo_descuento: stringValue(maintenance.tipo_descuento),
    porcentaje_descuento: stringValue(maintenance.porcentaje_descuento),
    induccion_cliente: Boolean(maintenance.induccion_cliente),
    cliente_conforme: Boolean(maintenance.cliente_conforme),
  };

  return (
    <MaintenanceFormShell editing>
      <MaintenanceForm recordId={recordId} initialValues={initialValues} />
    </MaintenanceFormShell>
  );
}

export async function OperationalFormPage({
  module,
  entity,
  recordId,
}: {
  module: OperationalModule;
  entity: CashEntity | null;
  recordId: string | null;
}) {
  if (module === "caja" ? entity === null : entity !== null) {
    notFound();
  }

  const supabase = await getAuthenticatedSupabase();
  if (module === "mantenciones") {
    return loadMaintenanceForm(supabase, recordId);
  }

  let record: OperationalRecord | null = null;
  if (recordId) {
    const { data, error } = await supabase
      .from(getOperationalTable(module, entity))
      .select("*")
      .eq("id", recordId)
      .eq("oculto", false)
      .maybeSingle();
    if (error) {
      throw new Error(`No se pudo consultar el registro: ${error.message}`);
    }
    if (!data) {
      notFound();
    }
    record = data as OperationalRecord;
  }

  const options: Partial<Record<"accounts" | "maintenance", SelectOption[]>> =
    {};
  const optionErrors: string[] = [];

  if (
    module === "gastos" ||
    module === "sueldo" ||
    (module === "caja" && entity === "movimiento")
  ) {
    const { data, error } = await supabase
      .from("caja_cuentas")
      .select("id, nombre")
      .eq("oculto", false)
      .order("nombre", { ascending: true });
    if (error) {
      optionErrors.push(error.message);
    } else {
      options.accounts = (data ?? []).map((account) => ({
        value: account.id,
        label: account.nombre,
      }));
    }
  }

  if (module === "caja" && entity === "movimiento") {
    const { data, error } = await supabase
      .from("mantenciones")
      .select("id, fecha_servico, tipo_trabajo")
      .eq("oculto", false)
      .order("fecha_servico", { ascending: false })
      .limit(200);
    if (error) {
      optionErrors.push(error.message);
    } else {
      options.maintenance = (data ?? []).map((maintenance) => ({
        value: maintenance.id,
        label: `${new Date(maintenance.fecha_servico).toLocaleDateString("es-CL")} · ${maintenance.tipo_trabajo}`,
      }));
    }
  }

  return (
    <OperationalFormShell
      module={module}
      entity={entity}
      editing={recordId !== null}
    >
      <OperationalForm
        module={module}
        entity={entity}
        recordId={recordId}
        record={record}
        options={options}
        optionErrors={optionErrors}
      />
    </OperationalFormShell>
  );
}
