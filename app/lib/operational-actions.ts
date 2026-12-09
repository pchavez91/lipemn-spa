"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  getFormFields,
  getOperationalTable,
  type CashEntity,
  type OperationalEntity,
  type OperationalModule,
} from "./operational-modules";
import { getAuthenticatedSupabase } from "./operational-server";

export type OperationalActionState = {
  error?: string;
  success?: string;
  recordId?: string;
};

const moduleNames: OperationalModule[] = [
  "mantenciones",
  "gastos",
  "sueldo",
  "herramientas",
  "caja",
];

function isOperationalModule(value: string): value is OperationalModule {
  return moduleNames.some((name) => name === value);
}

function isCashEntity(value: OperationalEntity): value is CashEntity {
  return value === "cuenta" || value === "movimiento";
}

function getString(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function exceedsPostgresBigint(value: string) {
  const normalized = value.replace(/^0+(?=\d)/, "");
  const maximum = "9223372036854775807";
  return (
    normalized.length > maximum.length ||
    (normalized.length === maximum.length && normalized > maximum)
  );
}

function modulePath(module: OperationalModule) {
  return `/${module}`;
}

export async function saveOperationalRecord(
  module: OperationalModule,
  entity: OperationalEntity,
  recordId: string | null,
  _previousState: OperationalActionState,
  formData: FormData,
): Promise<OperationalActionState> {
  if (!isOperationalModule(module) || module === "mantenciones") {
    return { error: "El módulo solicitado no es válido." };
  }
  if (module === "caja" && !isCashEntity(entity)) {
    return { error: "Selecciona si deseas guardar una cuenta o un movimiento." };
  }
  if (module !== "caja" && entity !== null) {
    return { error: "La entidad indicada no corresponde a este módulo." };
  }

  const editing = recordId !== null;
  const fields = getFormFields(module, entity, editing);
  const values: Record<string, string | boolean | null> = {};

  for (const field of fields) {
    if (field.kind === "checkbox") {
      values[field.name] = formData.has(field.name);
      continue;
    }

    const rawValue = getString(formData, field.name);
    if (!rawValue) {
      if (field.required) {
        return { error: `Completa el campo «${field.label}».` };
      }
      values[field.name] = null;
      continue;
    }

    if (field.kind === "number") {
      if (!/^\d+$/.test(rawValue)) {
        return { error: `Ingresa un número entero válido en «${field.label}».` };
      }
      if (exceedsPostgresBigint(rawValue)) {
        return { error: `El valor de «${field.label}» supera el límite permitido.` };
      }
      values[field.name] = rawValue;
      continue;
    }

    if (field.kind === "date" && Number.isNaN(Date.parse(rawValue))) {
      return { error: `La fecha de «${field.label}» no es válida.` };
    }

    if (field.maxLength && rawValue.length > field.maxLength) {
      return {
        error: `«${field.label}» no puede superar ${field.maxLength} caracteres.`,
      };
    }

    if (
      field.kind === "select" &&
      field.options &&
      !field.options.some((option) => option.value === rawValue)
    ) {
      return { error: `Selecciona una opción válida para «${field.label}».` };
    }

    values[field.name] = rawValue;
  }

  if (module === "caja" && entity === "cuenta" && !editing) {
    values.meta_mensual ??= "15000000";
    values.saldo_actual ??= "0";
  }
  if (module === "caja" && entity === "movimiento") {
    values.origen_tipo ??= "particular";
    values.tipo_documento ??= "sin_documento";
  }
  if (module === "sueldo") {
    values.tipo_movimiento ??= "sueldo";
    values.beneficiario ??= "Dueño / Técnico";
  }
  if (module === "gastos") {
    values.categoria ??= "insumos_repuestos";
    values.tipo_documento ??= "factura";
  }

  const modificationReason = getString(formData, "motivo_modificacion");
  if (editing && !modificationReason) {
    return { error: "El motivo de modificación es obligatorio." };
  }
  if (editing && modificationReason.length > 1000) {
    return { error: "El motivo de modificación no puede superar 1000 caracteres." };
  }

  const supabase = await getAuthenticatedSupabase();

  if (module === "caja" && entity === "movimiento") {
    const accountId = values.cuenta_id;
    if (typeof accountId === "string") {
      const { data: account, error } = await supabase
        .from("caja_cuentas")
        .select("id")
        .eq("id", accountId)
        .eq("oculto", false)
        .maybeSingle();
      if (error) {
        return { error: `No se pudo validar la cuenta: ${error.message}` };
      }
      if (!account) {
        return { error: "La cuenta seleccionada no está disponible." };
      }
    }

    const maintenanceId = values.mantencion_id;
    if (typeof maintenanceId === "string") {
      const { data: maintenance, error } = await supabase
        .from("mantenciones")
        .select("id")
        .eq("id", maintenanceId)
        .eq("oculto", false)
        .maybeSingle();
      if (error) {
        return { error: `No se pudo validar la mantención: ${error.message}` };
      }
      if (!maintenance) {
        return { error: "La mantención seleccionada no está disponible." };
      }
    }
  }

  const table = getOperationalTable(module, entity);
  const payload = {
    ...values,
    ...(editing
      ? {
          motivo_modificacion: modificationReason,
          actualizado_en: new Date().toISOString(),
        }
      : {}),
  };

  if (editing && recordId) {
    const { data, error } = await supabase
      .from(table)
      .update(payload)
      .eq("id", recordId)
      .eq("oculto", false)
      .select("id")
      .maybeSingle();

    if (error) {
      return { error: `No se pudo modificar el registro: ${error.message}` };
    }
    if (!data) {
      return { error: "El registro ya no existe o está oculto." };
    }
  } else {
    const { error } = await supabase.from(table).insert(payload);
    if (error) {
      return { error: `No se pudo guardar el registro: ${error.message}` };
    }
  }

  revalidatePath(modulePath(module));
  revalidatePath("/inicio");
  redirect(
    module === "caja" ? `${modulePath(module)}?tipo=${entity}` : modulePath(module),
  );
}

export async function hideOperationalRecord(
  module: OperationalModule,
  entity: OperationalEntity,
  _previousState: OperationalActionState,
  formData: FormData,
): Promise<OperationalActionState> {
  if (!isOperationalModule(module) || module === "mantenciones") {
    return { error: "El módulo solicitado no es válido." };
  }
  if (module === "caja" && !isCashEntity(entity)) {
    return { error: "Selecciona la tabla que contiene el registro." };
  }
  if (module !== "caja" && entity !== null) {
    return { error: "La entidad indicada no corresponde a este módulo." };
  }

  const recordId = getString(formData, "record_id");
  if (!recordId) {
    return { error: "Selecciona un registro para eliminar." };
  }

  const supabase = await getAuthenticatedSupabase();
  const table = getOperationalTable(module, entity);
  const { data: record, error: lookupError } = await supabase
    .from(table)
    .select("*")
    .eq("id", recordId)
    .eq("oculto", false)
    .maybeSingle();

  if (lookupError) {
    return { error: `No se pudo consultar el registro: ${lookupError.message}` };
  }
  if (!record) {
    return { error: "El registro ya no existe o está oculto." };
  }

  const recordDate =
    record.creado_en ?? record.created_at ?? record.fecha_servico ?? record.fecha;
  const timestamp = recordDate ? new Date(recordDate).getTime() : Number.NaN;
  const requiresReason =
    !Number.isFinite(timestamp) || Date.now() - timestamp >= 3 * 24 * 60 * 60 * 1000;
  const userReason = getString(formData, "motivo_eliminacion");

  if (requiresReason && !userReason) {
    return {
      error: "Este registro tiene 3 días o más. El motivo de eliminación es obligatorio.",
    };
  }

  if (userReason.length > 1000) {
    return { error: "El motivo de eliminación no puede superar 1000 caracteres." };
  }

  const reason =
    userReason ||
    "Eliminación sin motivo especificado para un registro menor a 3 días.";
  const { data, error } = await supabase
    .from(table)
    .update({
      oculto: true,
      ocultado_en: new Date().toISOString(),
      motivo_eliminacion: reason,
      actualizado_en: new Date().toISOString(),
    })
    .eq("id", recordId)
    .eq("oculto", false)
    .select("id")
    .maybeSingle();

  if (error) {
    return { error: `No se pudo ocultar el registro: ${error.message}` };
  }
  if (!data) {
    return { error: "El registro ya no existe o fue ocultado por otro usuario." };
  }

  revalidatePath(modulePath(module));
  revalidatePath("/inicio");
  return { success: "El registro quedó oculto y se guardó en el historial." };
}

export async function saveMaintenanceRecord(
  recordId: string | null,
  _previousState: OperationalActionState,
  formData: FormData,
): Promise<OperationalActionState> {
  const requiredNames = [
    "nombre",
    "rut",
    "telefono",
    "direccion",
    "tipo_calefactor",
    "modelo",
    "origen_trabajo",
    "tipo_trabajo",
    "fecha_servico",
    "monto_cobrado",
  ];
  const customer = {
    nombre: getString(formData, "nombre"),
    rut: getString(formData, "rut"),
    telefono: getString(formData, "telefono"),
    email: getString(formData, "email") || null,
    direccion: getString(formData, "direccion"),
  };
  const equipment = {
    tipo_calefactor: getString(formData, "tipo_calefactor"),
    modelo: getString(formData, "modelo"),
    numero_serie: getString(formData, "numero_serie") || null,
  };
  const baseAmount = getString(formData, "monto_cobrado");
  const discountApplied = formData.has("aplica_descuento");
  const discountType = getString(formData, "tipo_descuento");
  const discountPercentage = getString(formData, "porcentaje_descuento");
  const serviceDate = new Date(getString(formData, "fecha_servico"));
  const modificationReason = getString(formData, "motivo_modificacion");

  if (requiredNames.some((name) => !getString(formData, name))) {
    return { error: "Completa todos los campos obligatorios." };
  }
  const maximumLengths: Record<string, number> = {
    nombre: 160,
    rut: 20,
    telefono: 40,
    email: 254,
    direccion: 240,
    tipo_calefactor: 20,
    modelo: 120,
    numero_serie: 120,
    origen_trabajo: 20,
    tipo_trabajo: 160,
    observaciones: 3000,
    tipo_descuento: 120,
    motivo_modificacion: 1000,
  };
  for (const [name, maximum] of Object.entries(maximumLengths)) {
    if (getString(formData, name).length > maximum) {
      return {
        error: `El campo «${name}» no puede superar ${maximum} caracteres.`,
      };
    }
  }
  if (!["Leña", "Pellet", "Otro"].includes(equipment.tipo_calefactor)) {
    return { error: "Selecciona un tipo de calefactor válido." };
  }
  if (!["Particular", "Bosca"].includes(getString(formData, "origen_trabajo"))) {
    return { error: "Selecciona un origen de trabajo válido." };
  }
  if (customer.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) {
    return { error: "Ingresa un correo electrónico válido." };
  }
  if (!/^\d+$/.test(baseAmount)) {
    return { error: "El monto cobrado debe ser un número entero no negativo." };
  }
  if (exceedsPostgresBigint(baseAmount)) {
    return { error: "El monto cobrado supera el límite permitido." };
  }
  if (discountApplied && (!discountType || !discountPercentage)) {
    return { error: "Completa el tipo y porcentaje del descuento aplicado." };
  }
  if (
    discountApplied &&
    (!/^\d+(\.\d{1,2})?$/.test(discountPercentage) ||
      Number(discountPercentage) < 0 ||
      Number(discountPercentage) > 100)
  ) {
    return { error: "El descuento debe estar entre 0 y 100 por ciento." };
  }
  if (Number.isNaN(serviceDate.getTime())) {
    return { error: "La fecha del servicio no es válida." };
  }
  if (recordId && !modificationReason) {
    return { error: "El motivo de modificación es obligatorio." };
  }

  const percentage = discountApplied ? Number(discountPercentage) : 0;
  const finalAmount = Math.round(Number(baseAmount) * (1 - percentage / 100));
  const service = {
    origen_trabajo: getString(formData, "origen_trabajo"),
    tipo_trabajo: getString(formData, "tipo_trabajo"),
    exito: formData.has("exito"),
    observaciones: getString(formData, "observaciones") || null,
    monto_cobrado: baseAmount,
    aplica_descuento: discountApplied,
    tipo_descuento: discountApplied ? discountType : null,
    porcentaje_descuento: discountApplied ? discountPercentage : 0,
    monto_final: finalAmount,
    induccion_cliente: formData.has("induccion_cliente"),
    cliente_conforme: formData.has("cliente_conforme"),
    fecha_servico: serviceDate.toISOString(),
  };

  const supabase = await getAuthenticatedSupabase();
  let equipmentId: string;
  let clientId: string;

  if (recordId) {
    const { data: existingMaintenance, error: maintenanceLookupError } =
      await supabase
        .from("mantenciones")
        .select("id, equipo_id")
        .eq("id", recordId)
        .eq("oculto", false)
        .maybeSingle();
    if (maintenanceLookupError) {
      return {
        error: `No se pudo consultar la mantención: ${maintenanceLookupError.message}`,
      };
    }
    if (!existingMaintenance) {
      return { error: "La mantención ya no existe o está oculta." };
    }

    const { data: existingEquipment, error: equipmentLookupError } =
      await supabase
        .from("equipos")
        .select("id, cliente_id")
        .eq("id", existingMaintenance.equipo_id)
        .maybeSingle();
    if (equipmentLookupError) {
      return {
        error: `No se pudo consultar el equipo: ${equipmentLookupError.message}`,
      };
    }
    if (!existingEquipment) {
      return { error: "No se encontró el equipo asociado a esta mantención." };
    }

    const { error: clientUpdateError } = await supabase
      .from("clientes")
      .update({
        ...customer,
        motivo_modificacion: modificationReason,
      })
      .eq("id", existingEquipment.cliente_id);
    if (clientUpdateError) {
      return {
        error: `No se pudieron actualizar los datos del cliente: ${clientUpdateError.message}`,
      };
    }

    const { error: equipmentUpdateError } = await supabase
      .from("equipos")
      .update({
        ...equipment,
        motivo_modificacion: modificationReason,
      })
      .eq("id", existingEquipment.id);
    if (equipmentUpdateError) {
      return {
        error: `Los datos del cliente se actualizaron, pero no se pudo actualizar el equipo: ${equipmentUpdateError.message}`,
      };
    }

    const { data: updatedMaintenance, error: maintenanceUpdateError } = await supabase
      .from("mantenciones")
      .update({
        ...service,
        motivo_modificacion: modificationReason,
        actualizado_en: new Date().toISOString(),
      })
      .eq("id", recordId)
      .eq("oculto", false)
      .select("id")
      .maybeSingle();
    if (maintenanceUpdateError) {
      return {
        error: `El cliente y el equipo se actualizaron, pero no se pudo guardar la mantención: ${maintenanceUpdateError.message}`,
      };
    }
    if (!updatedMaintenance) {
      return {
        error: "El cliente y el equipo se actualizaron, pero la mantención ya no está disponible.",
      };
    }
    revalidatePath("/mantenciones");
    revalidatePath("/inicio");
    return {
      success: "Mantención guardada.",
      recordId: updatedMaintenance.id,
    };
  }

  let clientWasCreated = false;
  let equipmentWasCreated = false;
  const { data: existingClient, error: clientLookupError } = await supabase
    .from("clientes")
    .select("id")
    .eq("rut", customer.rut)
    .maybeSingle();

  if (clientLookupError) {
    return { error: `No se pudo buscar el cliente: ${clientLookupError.message}` };
  }

  if (existingClient) {
    clientId = existingClient.id;
  } else {
    const { data: newClient, error: clientInsertError } = await supabase
      .from("clientes")
      .insert(customer)
      .select("id")
      .single();
    if (clientInsertError) {
      return { error: `No se pudo guardar el cliente: ${clientInsertError.message}` };
    }
    clientId = newClient.id;
    clientWasCreated = true;
  }

  const { data: newEquipment, error: equipmentInsertError } = await supabase
    .from("equipos")
    .insert({ ...equipment, cliente_id: clientId })
    .select("id")
    .single();
  if (equipmentInsertError) {
    return {
      error: `No se pudo guardar el equipo: ${equipmentInsertError.message}${
        clientWasCreated
          ? " El cliente quedó guardado y se reutilizará por RUT al reintentar."
          : ""
      }`,
    };
  }
  equipmentId = newEquipment.id;
  equipmentWasCreated = true;

  const { data: newMaintenance, error: maintenanceInsertError } = await supabase
    .from("mantenciones")
    .insert({ ...service, equipo_id: equipmentId })
    .select("id")
    .single();
  if (maintenanceInsertError) {
    return {
      error: `No se pudo guardar la mantención: ${maintenanceInsertError.message} El ${
        equipmentWasCreated ? "equipo" : "registro"
      } ya quedó guardado; revisa esos datos antes de reintentar.`,
    };
  }

  revalidatePath("/mantenciones");
  revalidatePath("/inicio");
  return {
    success: "Mantención guardada.",
    recordId: newMaintenance.id,
  };
}

