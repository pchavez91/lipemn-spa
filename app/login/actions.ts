"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { cookies } from "next/headers";

export type LoginState = {
  error?: string;
};

export async function signIn(
  _previousState: LoginState | undefined,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "Ingresa tu correo electrónico y contraseña." };
  }

  const supabase = createClient(await cookies());
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return {
      error: "No se pudo iniciar sesión. Revisa tus credenciales e inténtalo nuevamente.",
    };
  }

  redirect("/inicio");
}

export async function signOut(_formData: FormData): Promise<void> {
  const supabase = createClient(await cookies());
  const { error } = await supabase.auth.signOut();

  if (error) {
    throw error;
  }

  redirect("/login");
}
