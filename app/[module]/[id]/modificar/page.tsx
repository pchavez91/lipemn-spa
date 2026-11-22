import { notFound } from "next/navigation";
import { OperationalFormPage } from "@/app/components/operational-form-page";
import type {
  CashEntity,
  OperationalModule,
} from "@/app/lib/operational-modules";

function parseModule(value: string): OperationalModule | null {
  switch (value) {
    case "mantenciones":
    case "gastos":
    case "sueldo":
    case "herramientas":
    case "caja":
      return value;
    default:
      return null;
  }
}

function parseCashEntity(value: string | string[] | undefined): CashEntity {
  if (value === "cuenta" || value === "movimiento") {
    return value;
  }
  return "movimiento";
}

export default async function ModifyOperationalRecordPage({
  params,
  searchParams,
}: {
  params: Promise<{ module: string; id: string }>;
  searchParams: Promise<{ tipo?: string | string[] }>;
}) {
  const { module: rawModule, id } = await params;
  const module = parseModule(rawModule);
  if (!module) {
    notFound();
  }

  const query = await searchParams;
  const entity = module === "caja" ? parseCashEntity(query.tipo) : null;

  return (
    <OperationalFormPage
      module={module}
      entity={entity}
      recordId={id}
    />
  );
}
