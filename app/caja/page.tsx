import { OperationalListing } from "@/app/components/operational-listing";

export default async function CajaPage({
  searchParams,
}: {
  searchParams: Promise<{ tipo?: string | string[] }>;
}) {
  const { tipo } = await searchParams;
  const initialCashEntity = tipo === "cuenta" ? "cuenta" : "movimiento";
  return (
    <OperationalListing
      module="caja"
      initialCashEntity={initialCashEntity}
    />
  );
}
