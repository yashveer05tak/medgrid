"use client";

import React, { useState } from "react";
import { formatINR } from "@/lib/money";
import { Panel } from "@/components/ui/primitives";

export interface DailyPoint {
  date: string;
  label: string;
  invoiceCount: number;
  salesPaise: number | null;
  purchasesPaise: number | null;
}

export interface ExpiryHorizon {
  expiredUnits: number;
  expiring30dUnits: number;
  expiring90dUnits: number;
  healthyUnits: number;
  totalUnits: number;
}

export function SevenDayTrendChart({
  series,
  isAdmin,
}: {
  series: DailyPoint[];
  isAdmin: boolean;
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const values = series.map((d) =>
    isAdmin ? Math.max(d.salesPaise ?? 0, d.purchasesPaise ?? 0) : d.invoiceCount
  );
  const maxVal = Math.max(1, ...values);
  const activePoint = activeIdx != null ? series[activeIdx] : series[series.length - 1];

  return (
    <Panel className="p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
            {isAdmin ? "7-Day Sales & Purchase Flow" : "7-Day Billing Throughput"}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
            {activePoint ? (
              isAdmin ? (
                <span className="tabular-nums">
                  {activePoint.label}: Sales {formatINR(activePoint.salesPaise ?? 0)} ({activePoint.invoiceCount} bills), Purchases {formatINR(activePoint.purchasesPaise ?? 0)}
                </span>
              ) : (
                <span className="tabular-nums">
                  {activePoint.label}: {activePoint.invoiceCount} invoices issued
                </span>
              )
            ) : (
              "Daily activity across the last 7 IST days"
            )}
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs text-[var(--ink-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[var(--accent-primary)]" />
            {isAdmin ? "Sales" : "Invoices"}
          </span>
          {isAdmin ? (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--clinical-blue)]" />
              Purchases
            </span>
          ) : null}
        </div>
      </div>

      <div className="relative h-48 w-full">
        <svg
          viewBox="0 0 560 176"
          className="h-full w-full overflow-visible"
          role="img"
          aria-label="7-day activity bar chart"
        >
          {[0.25, 0.5, 0.75, 1].map((frac) => {
            const y = 144 - frac * 124;
            return (
              <line
                key={frac}
                x1={0}
                y1={y}
                x2={560}
                y2={y}
                stroke="var(--border-subtle)"
                strokeDasharray="3 3"
              />
            );
          })}
          <text
            x={2}
            y={14}
            className="fill-[var(--ink-muted)] text-[11px] tabular-nums"
          >
            {isAdmin ? formatINR(maxVal) : `${maxVal} bills`}
          </text>

          {series.map((d, idx) => {
            const slotW = 560 / Math.max(1, series.length);
            const centerX = idx * slotW + slotW / 2;
            const isActive = activeIdx === idx;
            const primaryVal = isAdmin ? (d.salesPaise ?? 0) : d.invoiceCount;
            const secondaryVal = isAdmin ? (d.purchasesPaise ?? 0) : 0;

            const h1 = primaryVal > 0 ? Math.max(6, (primaryVal / maxVal) * 124) : 0;
            const h2 = secondaryVal > 0 ? Math.max(6, (secondaryVal / maxVal) * 124) : 0;
            const ariaSummary = isAdmin
              ? `${d.label}: Sales ${formatINR(primaryVal)}, Purchases ${formatINR(secondaryVal)}, ${d.invoiceCount} bills`
              : `${d.label}: ${d.invoiceCount} invoices`;

            return (
              <g
                key={d.date}
                tabIndex={0}
                role="button"
                aria-label={ariaSummary}
                onMouseEnter={() => setActiveIdx(idx)}
                onMouseLeave={() => setActiveIdx(null)}
                onFocus={() => setActiveIdx(idx)}
                onBlur={() => setActiveIdx(null)}
                onClick={() => setActiveIdx(idx)}
                className="cursor-pointer focus:outline-none"
              >
                <rect
                  x={idx * slotW + 4}
                  y={8}
                  width={slotW - 8}
                  height={140}
                  rx={6}
                  fill={isActive ? "var(--bg-muted)" : "transparent"}
                />
                {isAdmin ? (
                  <>
                    <rect
                      x={centerX - 16}
                      y={primaryVal > 0 ? 144 - h1 : 142}
                      width={14}
                      height={primaryVal > 0 ? h1 : 2}
                      rx={3}
                      fill={primaryVal > 0 ? "var(--accent-primary)" : "var(--border-subtle)"}
                    />
                    <rect
                      x={centerX + 2}
                      y={secondaryVal > 0 ? 144 - h2 : 142}
                      width={14}
                      height={secondaryVal > 0 ? h2 : 2}
                      rx={3}
                      fill={secondaryVal > 0 ? "var(--clinical-blue)" : "var(--border-subtle)"}
                    />
                  </>
                ) : (
                  <rect
                    x={centerX - 12}
                    y={primaryVal > 0 ? 144 - h1 : 142}
                    width={24}
                    height={primaryVal > 0 ? h1 : 2}
                    rx={4}
                    fill={primaryVal > 0 ? "var(--accent-primary)" : "var(--border-subtle)"}
                  />
                )}
                <text
                  x={centerX}
                  y={166}
                  textAnchor="middle"
                  className="fill-[var(--ink-secondary)] text-[13px] font-medium"
                >
                  {d.label}
                </text>
              </g>
            );
          })}
        </svg>
        <table className="sr-only">
          <caption>Daily activity breakdown</caption>
          <thead>
            <tr>
              <th>Date</th>
              <th>Invoices</th>
              {isAdmin ? <th>Sales</th> : null}
              {isAdmin ? <th>Purchases</th> : null}
            </tr>
          </thead>
          <tbody>
            {series.map((d) => (
              <tr key={d.date}>
                <td>{d.label}</td>
                <td>{d.invoiceCount}</td>
                {isAdmin ? <td>{formatINR(d.salesPaise ?? 0)}</td> : null}
                {isAdmin ? <td>{formatINR(d.purchasesPaise ?? 0)}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export function ExpiryHorizonCard({ horizon }: { horizon: ExpiryHorizon }) {
  const total = Math.max(1, horizon.totalUnits);
  const segments = [
    {
      label: "Expired",
      units: horizon.expiredUnits,
      color: "bg-red-600",
      dot: "bg-red-600",
    },
    {
      label: "≤ 30 Days",
      units: horizon.expiring30dUnits,
      color: "bg-amber-500",
      dot: "bg-amber-500",
    },
    {
      label: "31–90 Days",
      units: horizon.expiring90dUnits,
      color: "bg-sky-600",
      dot: "bg-sky-600",
    },
    {
      label: "Healthy > 90d",
      units: horizon.healthyUnits,
      color: "bg-emerald-600",
      dot: "bg-emerald-600",
    },
  ];

  return (
    <Panel className="p-5">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[var(--ink-primary)]">
            Batch Expiry Horizon
          </h2>
          <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
            Shelf-life distribution across all on-hand units
          </p>
        </div>
        <span className="tabular-nums text-xs font-semibold text-[var(--ink-primary)]">
          {horizon.totalUnits} units
        </span>
      </div>

      {horizon.totalUnits === 0 ? (
        <p className="rounded-lg bg-[var(--bg-muted)] px-3 py-2 text-xs text-[var(--ink-secondary)]">
          No on-hand batch units recorded yet.
        </p>
      ) : (
        <div
          className="flex h-3.5 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]"
          role="img"
          aria-label={`Expiry horizon: ${segments.map((s) => `${s.label} ${s.units} units`).join(", ")}`}
        >
          {segments.map((seg) =>
            seg.units > 0 ? (
              <div
                key={seg.label}
                className={`${seg.color} min-w-[4px] transition-all`}
                style={{ width: `${(seg.units / total) * 100}%` }}
                title={`${seg.label}: ${seg.units} units`}
              />
            ) : null
          )}
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        {segments.map((seg) => (
          <div
            key={seg.label}
            className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2"
          >
            <span className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
              <span className={`h-2.5 w-2.5 rounded-full ${seg.dot}`} />
              {seg.label}
            </span>
            <span className="tabular-nums text-xs font-semibold text-[var(--ink-primary)]">
              {seg.units}
            </span>
          </div>
        ))}
      </div>
    </Panel>
  );
}
