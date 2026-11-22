"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { signOut } from "@/app/login/actions";

const navigationLinks = [
  { href: "/inicio", label: "Inicio" },
  { href: "/mantenciones", label: "Mantenciones" },
  { href: "/gastos", label: "Gastos" },
  { href: "/sueldo", label: "Sueldo y retiros" },
  { href: "/herramientas", label: "Herramientas" },
  { href: "/caja", label: "Caja" },
];

export function AppNavigation({ caption }: { caption?: string }) {
  const mobileNavigationRef = useRef<HTMLDetailsElement>(null);

  return (
    <>
      <header className="topbar app-topbar">
        <Link
          aria-label="Lipenm SpA: ir al Inicio"
          className="brand-home-link"
          href="/inicio"
        >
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
          <span className="brand-copy">
            <span className="brand-name">Lipenm SpA</span>
            {caption ? <span className="brand-caption">{caption}</span> : null}
          </span>
        </Link>

        <details className="mobile-navigation" ref={mobileNavigationRef}>
          <summary
            aria-controls="app-navigation-drawer"
            aria-label="Abrir o cerrar menú de navegación"
            className="menu-toggle"
          >
            <span aria-hidden="true" className="menu-icon-open">
              ☰
            </span>
            <span aria-hidden="true" className="menu-icon-close">
              ×
            </span>
          </summary>
          <nav
            aria-label="Módulos"
            className="app-drawer"
            id="app-navigation-drawer"
          >
            <div className="app-drawer-content">
              <div className="app-drawer-heading">
                <h2>Navegación</h2>
              </div>
              <div className="app-drawer-links">
                {navigationLinks.map((item) => (
                  <Link
                    className="app-drawer-link"
                    href={item.href}
                    key={item.href}
                    onNavigate={() => {
                      if (mobileNavigationRef.current) {
                        mobileNavigationRef.current.open = false;
                      }
                    }}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
              <form action={signOut} className="app-drawer-form">
                <button className="app-drawer-logout" type="submit">
                  Cerrar sesión
                </button>
              </form>
            </div>
          </nav>
        </details>

        <nav aria-label="Navegación principal" className="desktop-navigation">
          {navigationLinks.map((item) => (
            <Link
              className="desktop-nav-link"
              href={item.href}
              key={item.href}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <form action={signOut} className="desktop-logout-form">
          <button className="submit-button desktop-logout" type="submit">
            Cerrar sesión
          </button>
        </form>
      </header>
    </>
  );
}
