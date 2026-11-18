import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";

export default async function Page() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const { count, error } = await supabase
    .from("clientes")
    .select("*", { count: "exact", head: true });

  return (
    <main>
      <h1>Clientes</h1>
      {error ? (
        <p className="error" role="alert">
          No se pudo consultar la tabla clientes: {error.message}
        </p>
      ) : (
        <p>Consulta completada. Filas visibles: {count ?? 0}.</p>
      )}
    </main>
  );
}
