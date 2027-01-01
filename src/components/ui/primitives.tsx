import React from "react";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 text-sm text-[var(--ink-secondary)]">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Panel({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] ${className}`}
    >
      {children}
    </div>
  );
}

export function MetricTile({
  label,
  value,
  hint,
  icon,
  tone = "default",
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
  tone?: "default" | "emerald" | "blue" | "amber" | "red";
}) {
  const accentStrip = {
    default: "bg-[var(--border-strong)]",
    emerald: "bg-[var(--accent-primary)]",
    blue: "bg-[var(--clinical-blue)]",
    amber: "bg-amber-600",
    red: "bg-red-600",
  }[tone];

  return (
    <Panel className="relative overflow-hidden p-4">
      <div className={`absolute inset-y-0 left-0 w-1 ${accentStrip}`} aria-hidden="true" />
      <div className="flex items-start justify-between gap-2 pl-2">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--ink-secondary)]">{label}</p>
          <p className="tabular-nums mt-1.5 text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
            {value}
          </p>
          {hint ? (
            <p className="tabular-nums mt-1 text-xs text-[var(--ink-muted)]">{hint}</p>
          ) : null}
        </div>
        {icon ? (
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-muted)] text-[var(--ink-secondary)]">
            {icon}
          </div>
        ) : null}
      </div>
    </Panel>
  );
}

export function StatusBadge({
  tone,
  children,
}: {
  tone: "success" | "warning" | "danger" | "info" | "neutral";
  children: React.ReactNode;
}) {
  const styles = {
    success: "border-emerald-200 bg-emerald-50 text-emerald-800",
    warning: "border-amber-200 bg-amber-50 text-amber-800",
    danger: "border-red-200 bg-red-50 text-red-800",
    info: "border-sky-200 bg-sky-50 text-sky-800",
    neutral: "border-stone-200 bg-stone-100 text-stone-700",
  }[tone];

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${styles}`}
    >
      {children}
    </span>
  );
}

export function Button({
  children,
  variant = "primary",
  type = "button",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger" | "ghost";
}) {
  const variants = {
    primary:
      "bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-hover)] border border-transparent",
    secondary:
      "bg-white text-[var(--ink-primary)] border border-[var(--border-strong)] hover:bg-[var(--bg-muted)]",
    danger:
      "bg-red-700 text-white hover:bg-red-800 border border-transparent",
    ghost:
      "bg-transparent text-[var(--ink-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--ink-primary)] border border-transparent",
  }[variant];

  return (
    <button
      type={type}
      {...props}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${variants} ${className}`}
    >
      {children}
    </button>
  );
}

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(function Input({ className = "", ...props }, ref) {
  return (
    <input
      ref={ref}
      {...props}
      className={`w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus-visible:border-[var(--accent-primary)] focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]/25 focus-visible:outline-none disabled:bg-[var(--bg-muted)] ${className}`}
    />
  );
});

export function Select({
  className = "",
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={`w-full rounded-lg border border-[var(--border-strong)] bg-white px-3 py-2 text-sm text-[var(--ink-primary)] focus-visible:border-[var(--accent-primary)] focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]/25 focus-visible:outline-none disabled:bg-[var(--bg-muted)] ${className}`}
    >
      {children}
    </select>
  );
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="font-mono inline-flex items-center rounded border border-[var(--border-strong)] bg-[var(--bg-muted)] px-1.5 py-0.5 text-xs font-medium text-[var(--ink-secondary)]">
      {children}
    </kbd>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      <p className="text-sm font-semibold text-[var(--ink-primary)]">{title}</p>
      <p className="mt-1 max-w-sm text-xs text-[var(--ink-secondary)]">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
