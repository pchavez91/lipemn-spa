import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LoginForm } from "./login-form";
import { createClient } from "@/utils/supabase/server";

export default async function LoginPage() {
  const supabase = createClient(await cookies());
  const { data } = await supabase.auth.getClaims();

  if (data?.claims?.sub) {
    redirect("/inicio");
  }

  return (
    <main className="page">
      <header className="topbar">
        <div className="brand-mark" aria-hidden="true">
          L
        </div>
        <div>
          <p className="brand-name">Lipenm SpA</p>
        </div>
      </header>

      <section className="intro" aria-labelledby="page-title">
        <p className="eyebrow">Acceso al sistema</p>
        <h1 id="page-title">Iniciar sesión</h1>
        <p className="intro-copy">
          Ingresa con tus credenciales para administrar la operación de Lipem
          SpA.
        </p>
      </section>

      <LoginForm />
    </main>
  );
}
