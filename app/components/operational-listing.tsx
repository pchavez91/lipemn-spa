import { getAuthenticatedSupabase } from "@/app/lib/operational-server";
import {
  getOperationalOrderColumn,
  getOperationalTable,
  isMissingMaintenanceDateColumn,
  maintenanceDateColumns,
  type OperationalModule,
  type OperationalRecord,
} from "@/app/lib/operational-modules";
import { OperationalRecordBrowser } from "./operational-record-browser";

function getMaintenanceDate(record: OperationalRecord) {
  for (const column of maintenanceDateColumns) {
    const value = record[column];
    if (typeof value === "string" || typeof value === "number") {
      return value;
    }
  }
  return null;
}

function getMaintenanceTimestamp(record: OperationalRecord) {
  const value = getMaintenanceDate(record);
  return value === null ? Number.NaN : new Date(value).getTime();
}

async function loadMaintenanceRecords(
  supabase: Awaited<ReturnType<typeof getAuthenticatedSupabase>>,
) {
  let lastMissingColumnError: { code: string; message: string } | null = null;

  for (const dateColumn of maintenanceDateColumns) {
    const { data, error } = await supabase
      .from("mantenciones")
      .select("*")
      .eq("oculto", false)
      .order(dateColumn, { ascending: false })
      .limit(500);

    if (!error) {
      return { data: (data ?? []) as OperationalRecord[], error: null };
    }

    if (!isMissingMaintenanceDateColumn(error)) {
      return { data: null, error };
    }
    lastMissingColumnError = error;
  }

  return {
    data: null,
    error: lastMissingColumnError ?? {
      code: "DATE_COLUMN_NOT_FOUND",
      message: "No se encontró una columna de fecha compatible en mantenciones.",
    },
  };
}

async function loadRecords(
  module: OperationalModule,
  entity: "cuenta" | "movimiento" | null,
) {
  const supabase = await getAuthenticatedSupabase();
  const table = getOperationalTable(module, entity);
  const { data, error } =
    module === "mantenciones"
      ? await loadMaintenanceRecords(supabase)
      : await supabase
          .from(table)
          .select("*")
          .eq("oculto", false)
          .order(getOperationalOrderColumn(module, entity), {
            ascending: module === "caja" && entity === "cuenta",
          })
          .limit(500);

  let records = (data ?? []) as OperationalRecord[];
  if (error || records.length === 0) {
    return { records, error: error?.message ?? null };
  }

  if (module === "mantenciones") {
    records.sort(
      (left, right) =>
        getMaintenanceTimestamp(right) - getMaintenanceTimestamp(left),
    );
    const equipmentIds = Array.from(
      new Set(
        records
          .map((record) => record.equipo_id)
          .filter((id): id is string => typeof id === "string"),
      ),
    );
    if (equipmentIds.length === 0) {
      return { records, error: null };
    }

    const { data: equipmentRows, error: equipmentError } = await supabase
      .from("equipos")
      .select("id, modelo, cliente_id")
      .in("id", equipmentIds);
    if (equipmentError) {
      return { records, error: equipmentError.message };
    }

    const equipmentById = new Map(
      (equipmentRows ?? []).map((equipment) => [equipment.id, equipment]),
    );
    const clientIds = Array.from(
      new Set(
        (equipmentRows ?? [])
          .map((equipment) => equipment.cliente_id)
          .filter((id): id is string => typeof id === "string"),
      ),
    );
    const { data: customerRows, error: customerError } =
      clientIds.length > 0
        ? await supabase
            .from("clientes")
            .select("id, nombre")
            .in("id", clientIds)
        : { data: [], error: null };
    if (customerError) {
      return { records, error: customerError.message };
    }
    const customerById = new Map(
      (customerRows ?? []).map((customer) => [customer.id, customer]),
    );

    records = records.map((record) => {
      const equipment = equipmentById.get(String(record.equipo_id));
      const customer = equipment
        ? customerById.get(String(equipment.cliente_id))
        : undefined;
      return {
        ...record,
        fecha_servico: getMaintenanceDate(record),
        equipo_modelo: equipment?.modelo,
        cliente_nombre: customer?.nombre,
      };
    });
  }

  if (module === "caja" && entity === "movimiento") {
    const accountIds = Array.from(
      new Set(
        records
          .map((record) => record.cuenta_id)
          .filter((id): id is string => typeof id === "string"),
      ),
    );
    if (accountIds.length === 0) {
      return { records, error: null };
    }
    const { data: accountRows, error: accountError } = await supabase
      .from("caja_cuentas")
      .select("id, nombre")
      .in("id", accountIds);
    if (accountError) {
      return { records, error: accountError.message };
    }
    const accountById = new Map(
      (accountRows ?? []).map((account) => [account.id, account]),
    );
    records = records.map((record) => ({
      ...record,
      cuenta_nombre: accountById.get(String(record.cuenta_id))?.nombre,
    }));
  }

  return { records, error: null };
}

export async function OperationalListing({
  module,
  initialCashEntity = "movimiento",
}: {
  module: OperationalModule;
  initialCashEntity?: "cuenta" | "movimiento";
}) {
  if (module === "caja") {
    const [accounts, movements] = await Promise.all([
      loadRecords(module, "cuenta"),
      loadRecords(module, "movimiento"),
    ]);

    return (
      <OperationalRecordBrowser
        module={module}
        accounts={accounts.records}
        movements={movements.records}
        initialCashEntity={initialCashEntity}
        errors={[accounts.error, movements.error].filter(
          (message): message is string => message !== null,
        )}
      />
    );
  }

  const result = await loadRecords(module, null);
  return (
    <OperationalRecordBrowser
      module={module}
      records={result.records}
      errors={result.error ? [result.error] : []}
    />
  );
}
