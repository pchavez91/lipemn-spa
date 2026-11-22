"use client";

import { useActionState } from "react";
import { signIn } from "./actions";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(signIn, undefined);

  return (
    <form className="form-card" action={formAction}>
      <section className="form-section">
        <div className="field">
          <label htmlFor="email">Correo electrónico</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            placeholder="tu@empresa.cl"
            required
          />
        </div>
        <div className="field">
          <label htmlFor="password">Contraseña</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="Ingresa tu contraseña"
            required
          />
        </div>
        {state?.error ? (
          <p className="form-error" role="alert">
            {state.error}
          </p>
        ) : null}
      </section>
      <footer className="form-footer">
        <p className="privacy-note">
          Acceso privado para el equipo de Lipenm SpA.
        </p>
        <button className="submit-button" type="submit" disabled={pending}>
          {pending ? "Ingresando..." : "Iniciar sesión"}
        </button>
      </footer>
    </form>
  );
}
