import Link from "next/link";
import type { ReactNode } from "react";

// Cabeçalho + largura padrão de todas as páginas do painel.
// Regra do design system: o título é só o heading. Sem subtítulo e sem texto acima dele,
// no mesmo padrão em todas as páginas; ações usam o <Button> compartilhado.
export function Page({
  title,
  actions,
  children,
  width = "max-w-none",
}: {
  title: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  width?: string;
}) {
  return (
    <div className={`mx-auto space-y-6 px-4 py-6 sm:px-8 sm:py-8 ${width}`}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="min-w-0 text-title-h5 text-text-strong-950">{title}</h1>
        {actions}
      </header>
      {children}
    </div>
  );
}

// Controle segmentado do AlignUI (fundo cinza, item ativo branco com sombra), com links.
export function Segmented({
  items,
  label,
  onSelect,
}: {
  items: { href: string; label: string; active: boolean }[];
  label: string;
  /** Para uso em componentes cliente: troca o estado em vez de navegar. */
  onSelect?: (index: number) => void;
}) {
  return (
    <nav aria-label={label} className="inline-flex items-center gap-1 rounded-10 bg-bg-soft-200 p-1">
      {items.map((i, idx) => {
        const cls = `inline-flex h-7 items-center whitespace-nowrap rounded-md px-3 text-label-sm transition duration-300 ${
          i.active ? "bg-bg-white-0 text-text-strong-950 shadow-toggle-switch" : "text-text-soft-400 hover:text-text-strong-950"
        }`;
        return onSelect ? (
          <button key={i.label} type="button" aria-pressed={i.active} onClick={() => onSelect(idx)} className={cls}>
            {i.label}
          </button>
        ) : (
          <Link key={i.label} href={i.href} aria-current={i.active ? "page" : undefined} className={cls}>
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-stroke-soft-200 px-6 py-10 text-center">
      <p className="text-label-md text-text-strong-950">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-md text-paragraph-sm text-text-sub-600">{children}</p>}
    </div>
  );
}
