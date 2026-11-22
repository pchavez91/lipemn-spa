import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Image from "next/image";
import { LoginForm } from "./login-form";
import { createClient } from "@/utils/supabase/server";
import { getAuthClaims } from "@/utils/supabase/auth";

export default async function LoginPage() {
  const supabase = createClient(await cookies());
  const { claims } = await getAuthClaims(supabase);

  if (claims?.sub) {
    redirect("/inicio");
  }

  return (
    <main className="page login-page">
      <header className="topbar">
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
        </div>
      </header>

      <section className="intro" aria-labelledby="page-title">
        <p className="eyebrow">Acceso al sistema</p>
        <h1 id="page-title">Iniciar sesión</h1>
        <p className="intro-copy">
          Ingresa con tus credenciales para administrar la operación de Lipenm
          SpA.
        </p>
      </section>

      <LoginForm />
    </main>
  );
}
