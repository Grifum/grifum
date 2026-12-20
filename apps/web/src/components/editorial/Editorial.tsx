import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function SectionHeader({
  eyebrow,
  title,
  lede,
  align = "left",
}: {
  eyebrow?: string;
  title: React.ReactNode;
  lede?: React.ReactNode;
  align?: "left" | "split";
}) {
  if (align === "split") {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7 space-y-3">
          {eyebrow ? <div className="qp-eyebrow">{eyebrow}</div> : null}
          <h2 className="qp-display-lg text-fg">{title}</h2>
        </div>
        {lede ? <p className="lg:col-span-5 qp-lede lg:pb-1">{lede}</p> : null}
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-4">
      {eyebrow ? <div className="qp-eyebrow">{eyebrow}</div> : null}
      <h2 className="qp-display-lg text-fg">{title}</h2>
      {lede ? <p className="qp-lede">{lede}</p> : null}
    </div>
  );
}

export function PageHero({
  eyebrow,
  title,
  lede,
  actions,
  meta,
}: {
  eyebrow: string;
  title: React.ReactNode;
  lede: React.ReactNode;
  actions?: React.ReactNode;
  meta?: Array<{ label: string; value: React.ReactNode }>;
}) {
  return (
    <section className="border-b border-line pt-14 pb-12 lg:pt-20 lg:pb-16">
      <div className="qp-container">
        <div className="max-w-3xl space-y-5">
          <div className="qp-eyebrow">{eyebrow}</div>
          <h1 className="qp-display-lg text-fg">{title}</h1>
          <p className="qp-lede max-w-2xl">{lede}</p>
          {actions ? <div className="pt-2 flex flex-wrap items-center gap-3">{actions}</div> : null}
        </div>

        {meta && meta.length > 0 ? (
          <dl className="mt-12 pt-8 border-t border-line grid grid-cols-2 sm:grid-cols-4 gap-6">
            {meta.map((item) => (
              <div key={item.label} className="space-y-1">
                <dt className="font-mono text-xs text-fg-3">{item.label}</dt>
                <dd className="text-[15px] font-medium text-fg tabular-nums">{item.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
    </section>
  );
}

export function EditorialLink({
  href,
  children,
  external,
}: {
  href: string;
  children: React.ReactNode;
  external?: boolean;
}) {
  const cls =
    "inline-flex items-center gap-1.5 text-[15px] font-medium text-fg hover:text-accent transition-colors group";
  const arrow = (
    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
  );
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
        <span>{children}</span>
        {arrow}
      </a>
    );
  }
  return (
    <Link href={href} className={cls}>
      <span>{children}</span>
      {arrow}
    </Link>
  );
}

export function SpecList({
  rows,
}: {
  rows: Array<{ term: React.ReactNode; detail: React.ReactNode; mono?: boolean }>;
}) {
  return (
    <dl className="divide-y divide-line border-y border-line">
      {rows.map((row, idx) => (
        <div
          key={idx}
          className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-6 items-baseline"
        >
          <dt className="sm:col-span-4 text-sm text-fg-3">{row.term}</dt>
          <dd
            className={`sm:col-span-8 text-[15px] text-fg min-w-0 ${
              row.mono ? "font-mono text-[13.5px] break-all" : "break-words"
            }`}
          >
            {row.detail}
          </dd>
        </div>
      ))}
    </dl>
  );
}
