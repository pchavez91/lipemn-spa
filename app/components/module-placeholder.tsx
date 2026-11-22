import { AppNavigation } from "@/app/components/app-navigation";

type ModulePlaceholderProps = {
  section: string;
  icon: "receipt" | "salary" | "tools";
};

function PlaceholderIcon({ icon }: Pick<ModulePlaceholderProps, "icon">) {
  if (icon === "receipt") {
    return (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d="M13 7h22v34l-5-3-6 3-6-3-5 3V7Z" />
        <path d="M19 17h10M19 24h10M19 31h6" />
      </svg>
    );
  }

  if (icon === "salary") {
    return (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <rect x="7" y="12" width="34" height="25" rx="4" />
        <path d="M7 19h34M24 24v2m0 7v1m-4-8h8m-8 7h8" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path d="m29 10 9 9-6 6-9-9a11 11 0 0 1-13 13L7 39l4 4 10-10a11 11 0 0 0 13-13l6-6-9-9-6 6 4 4" />
    </svg>
  );
}

export function ModulePlaceholder({
  section,
  icon,
}: ModulePlaceholderProps) {
  return (
    <main className="page internal-page">
      <AppNavigation caption="Administración de calefactores" />

      <section className="construction-panel" aria-labelledby="construction-title">
        <div className="construction-icon">
          <PlaceholderIcon icon={icon} />
        </div>
        <p className="eyebrow">{section}</p>
        <h1 id="construction-title">Estamos trabajando en este módulo</h1>
        <p className="intro-copy">
          Esta sección estará disponible próximamente en el sistema de Lipenm
          SpA.
        </p>
      </section>
    </main>
  );
}
