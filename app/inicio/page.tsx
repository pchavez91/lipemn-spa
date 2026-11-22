import Link from "next/link";
import Image from "next/image";
import { cookies } from "next/headers";
import { DashboardChart, type MonthlyFinance } from "./dashboard-chart";
import { createClient } from "@/utils/supabase/server";
import { signOut } from "@/app/login/actions";

const CLP = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  maximumFractionDigits: 0,
});

function getChileDateParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Santiago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  return {
    year: Number(parts.find((part) => part.type === "year")?.value),
    month: Number(parts.find((part) => part.type === "month")?.value),
  };
}

function getChileMonthKey(value: string) {
  const dateOnly = /^(\d{4})-(\d{2})-\d{2}$/.exec(value);
  if (dateOnly) {
    return `${dateOnly[1]}-${dateOnly[2]}`;
  }

  const parts = getChileDateParts(new Date(value));
  return `${parts.year}-${String(parts.month).padStart(2, "0")}`;
}

function monthLabel(year: number, monthIndex: number) {
  return new Date(Date.UTC(year, monthIndex, 1))
    .toLocaleDateString("es-CL", { month: "short", timeZone: "UTC" })
    .replace(".", "");
}

function getMonthRange(year: number, month: number) {
  const start = Date.UTC(year, month - 1 - 11, 1) - 24 * 60 * 60 * 1000;
  const end = Date.UTC(year, month, 1) + 24 * 60 * 60 * 1000;
  return {
    start: new Date(start).toISOString(),
    end: new Date(end).toISOString(),
  };
}

function numericAmount(value: unknown) {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
}

export default async function InicioPage() {
  const supabase = createClient(await cookies());
  const now = new Date();
  const { year, month } = getChileDateParts(now);
  const currentKey = `${year}-${String(month).padStart(2, "0")}`;
  const { start, end } = getMonthRange(year, month);

  const [incomeResult, expenseResult, withdrawalResult, toolResult] =
    await Promise.all([
      supabase
        .from("mantenciones")
        .select("fecha_servico,monto_final")
        .eq("oculto", false)
        .gte("fecha_servico", start)
        .lt("fecha_servico", end),
      supabase
        .from("gastos_empresa")
        .select("fecha,monto")
        .eq("oculto", false)
        .gte("fecha", start)
        .lt("fecha", end),
      supabase
        .from("sueldos_retiros")
        .select("fecha,monto")
        .eq("oculto", false)
        .gte("fecha", start)
        .lt("fecha", end),
      supabase
        .from("herramientas")
        .select("id", { count: "exact", head: true })
        .eq("estado", "en_terreno")
        .eq("oculto", false),
    ]);

  const months: MonthlyFinance[] = Array.from({ length: 12 }, (_, index) => {
    const monthIndex = month - 1 - (11 - index);
    const date = new Date(Date.UTC(year, monthIndex, 1));
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    return {
      key,
      label: monthLabel(date.getUTCFullYear(), date.getUTCMonth()),
      ingresos: 0,
      gastos: expenseResult.error ? null : 0,
    };
  });
  const monthByKey = new Map(months.map((item) => [item.key, item]));

  if (!incomeResult.error) {
    for (const record of incomeResult.data ?? []) {
      const monthData = monthByKey.get(getChileMonthKey(record.fecha_servico));
      if (monthData) {
        monthData.ingresos += numericAmount(record.monto_final);
      }
    }
  }

  if (!expenseResult.error) {
    for (const record of expenseResult.data ?? []) {
      const monthData = monthByKey.get(getChileMonthKey(record.fecha));
      if (monthData && monthData.gastos !== null) {
        monthData.gastos += numericAmount(record.monto);
      }
    }
  }

  const current = monthByKey.get(currentKey);
  const currentIncome = incomeResult.error ? null : (current?.ingresos ?? 0);
  const currentExpenses = expenseResult.error ? null : (current?.gastos ?? 0);
  const currentWithdrawals = withdrawalResult.error
    ? null
    : (withdrawalResult.data ?? []).reduce(
        (total, record) =>
          getChileMonthKey(record.fecha) === currentKey
            ? total + numericAmount(record.monto)
            : total,
        0,
      );
  const errors = [
    incomeResult.error
      ? `Ingresos: ${incomeResult.error.message}`
      : null,
    expenseResult.error
      ? `Gastos: ${expenseResult.error.message}`
      : null,
    withdrawalResult.error
      ? `Sueldos y retiros: ${withdrawalResult.error.message}`
      : null,
    toolResult.error
      ? `Herramientas: ${toolResult.error.message}`
      : null,
  ].filter((message): message is string => message !== null);

  return (
    <main className="page dashboard-page">
      <header className="topbar dashboard-topbar">
        <div className="brand-block">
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
        </div>
        <nav className="dashboard-nav" aria-label="Navegación principal">
          <Link className="nav-link nav-link--active" href="/inicio">
            Inicio
          </Link>
          <Link className="nav-link" href="/mantenciones">
            Mantenciones
          </Link>
          <Link className="nav-link" href="/gastos">
            Gastos
          </Link>
          <Link className="nav-link" href="/sueldo">
            Sueldo y retiros
          </Link>
          <Link className="nav-link" href="/herramientas">
            Herramientas
          </Link>
          <Link className="nav-link" href="/caja">
            Caja
          </Link>
        </nav>
        <form action={signOut}>
          <button className="submit-button logout-button" type="submit">
            Cerrar sesión
          </button>
        </form>
      </header>

      <div className="dashboard-heading">
        <section className="intro" aria-labelledby="page-title">
          <p className="eyebrow">Panel de administración</p>
          <h1 id="page-title">Resumen del negocio</h1>
          <p className="intro-copy">
            Revisa el movimiento financiero y la operación de tu empresa.
          </p>
        </section>
        <p className="month-caption">
          {new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("es-CL", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })}
        </p>
      </div>

      {errors.length > 0 ? (
        <div className="data-warning" role="alert">
          <strong>No fue posible cargar algunos datos:</strong>
          <ul>
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
          <span>
            Revisa las columnas y políticas de gastos, sueldos y retiros,
            mantenciones y herramientas en Supabase.
          </span>
        </div>
      ) : null}

      <section className="kpi-grid" aria-label="Indicadores del mes">
        <article className="kpi-card">
          <p className="kpi-label">Total ingresos</p>
          <p className="kpi-value">
            {currentIncome === null ? "No disponible" : CLP.format(currentIncome)}
          </p>
          <p className="kpi-note">Según mantenciones registradas</p>
        </article>
        <article className="kpi-card">
          <p className="kpi-label">Gastos operativos</p>
          <p className="kpi-value">
            {currentExpenses === null ? "No disponible" : CLP.format(currentExpenses)}
          </p>
          <p className="kpi-note">Gastos de empresa del mes</p>
        </article>
        <article className="kpi-card">
          <p className="kpi-label">Sueldos y retiros</p>
          <p className="kpi-value">
            {currentWithdrawals === null
              ? "No disponible"
              : CLP.format(currentWithdrawals)}
          </p>
          <p className="kpi-note">Separados de los gastos operativos</p>
        </article>
        <article className="kpi-card">
          <p className="kpi-label">IVA estimado</p>
          <p className="kpi-value">No disponible</p>
          <p className="kpi-note">
            Falta registrar el tipo de documento tributario en los ingresos y
            gastos.
          </p>
        </article>
      </section>

      <DashboardChart
        months={months}
        currentMonth={currentKey}
        gastosAvailable={!expenseResult.error}
      />

      <div className="dashboard-bottom">
        <section className="panel" aria-labelledby="quick-links-heading">
          <header className="panel-heading">
            <div>
              <h2 id="quick-links-heading">Accesos directos</h2>
              <p>Continúa rápidamente con la operación diaria.</p>
            </div>
          </header>
          <div className="panel-body quick-links">
            <Link className="quick-link" href="/mantenciones">
              Ver mantenciones <span aria-hidden="true">→</span>
            </Link>
            <Link className="quick-link" href="/gastos">
              Registrar gasto <span aria-hidden="true">→</span>
            </Link>
            <Link className="quick-link" href="/sueldo">
              Registrar sueldo o retiro <span aria-hidden="true">→</span>
            </Link>
            <Link className="quick-link" href="/herramientas">
              Ver herramientas <span aria-hidden="true">→</span>
            </Link>
            <Link className="quick-link" href="/caja">
              Caja y movimientos <span aria-hidden="true">→</span>
            </Link>
          </div>
        </section>

        <section className="panel" aria-labelledby="tools-heading">
          <header className="panel-heading">
            <div>
              <h2 id="tools-heading">Herramientas en terreno</h2>
              <p>Elementos pendientes de devolución.</p>
            </div>
          </header>
          <div className="panel-body">
            {toolResult.error ? (
              <div className="tool-alert" role="status">
                <strong>Estado no disponible</strong>
                <p>Revisa la conexión con el módulo de herramientas.</p>
              </div>
            ) : toolResult.count ? (
              <div className="tool-alert" role="status">
                <strong>{toolResult.count} herramienta(s) en terreno</strong>
                <p>Hay elementos pendientes de devolución.</p>
              </div>
            ) : (
              <p className="privacy-note">No hay herramientas pendientes de devolución.</p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
