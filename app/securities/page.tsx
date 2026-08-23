"use client";

import { useState, useEffect, useCallback, useMemo } from "react";

import {
  getSecurities,
  getSecuritiesDates,
  type SecurityRow,
} from "@/lib/api";

type CellKind = "text" | "price" | "pct" | "num" | "bps";
type Scale = "none" | "diverging" | "sequential";

interface Column {
  key: string;
  label: string;
  short: string;
  accessor: (row: SecurityRow) => number | string | null;
  kind: CellKind;
  scale: Scale;
  group?: string;
}

interface Sort {
  key: string;
  dir: "asc" | "desc";
}

const SIGNAL_LABELS: Record<string, string> = {
  momentum: "Mom",
  reversal: "Rev",
  composite: "Comp",
};

function buildColumns(rows: SecurityRow[], signals: string[]): Column[] {
  const columns: Column[] = [
    {
      key: "ticker",
      label: "Ticker",
      short: "Ticker",
      accessor: (r) => r.ticker,
      kind: "text",
      scale: "none",
    },
    {
      key: "price",
      label: "Price",
      short: "Price",
      accessor: (r) => r.price,
      kind: "price",
      scale: "none",
    },
    {
      key: "return_1d",
      label: "1D",
      short: "1D",
      accessor: (r) => r.return_1d,
      kind: "pct",
      scale: "diverging",
    },
    {
      key: "return_5d",
      label: "5D",
      short: "5D",
      accessor: (r) => r.return_5d,
      kind: "pct",
      scale: "diverging",
    },
    {
      key: "return_1m",
      label: "1M",
      short: "1M",
      accessor: (r) => r.return_1m,
      kind: "pct",
      scale: "diverging",
    },
  ];

  // Per-signal value / score / alpha columns. Only include a metric column when
  // at least one row carries a value for it (drops e.g. composite value/score).
  const metrics: Array<{ key: "value" | "score" | "alpha"; label: string; kind: CellKind }> = [
    { key: "value", label: "Val", kind: "num" },
    { key: "score", label: "Score", kind: "num" },
    { key: "alpha", label: "α", kind: "bps" },
  ];

  for (const signal of signals) {
    const groupLabel = SIGNAL_LABELS[signal] ?? signal;
    for (const metric of metrics) {
      const hasData = rows.some((r) => r.signals[signal]?.[metric.key] != null);
      if (!hasData) continue;
      columns.push({
        key: `${signal}_${metric.key}`,
        label: `${groupLabel} ${metric.label}`,
        short: `${groupLabel} ${metric.label}`,
        accessor: (r) => r.signals[signal]?.[metric.key] ?? null,
        kind: metric.kind,
        scale: "diverging",
        group: signal,
      });
    }
  }

  columns.push(
    {
      key: "idio_vol",
      label: "Idio Vol",
      short: "Idio Vol",
      accessor: (r) => r.idio_vol,
      kind: "pct",
      scale: "sequential",
    },
    {
      key: "historical_beta",
      label: "Hist β",
      short: "Hist β",
      accessor: (r) => r.historical_beta,
      kind: "num",
      scale: "sequential",
    },
    {
      key: "predicted_beta",
      label: "Pred β",
      short: "Pred β",
      accessor: (r) => r.predicted_beta,
      kind: "num",
      scale: "sequential",
    },
    {
      key: "weight",
      label: "Weight",
      short: "Weight",
      accessor: (r) => r.weight,
      kind: "pct",
      scale: "diverging",
    },
    {
      key: "benchmark_weight",
      label: "Bench Wt",
      short: "Bench Wt",
      accessor: (r) => r.benchmark_weight,
      kind: "pct",
      scale: "sequential",
    },
  );

  return columns;
}

function formatCell(value: number | string | null, kind: CellKind): string {
  if (value == null) return "—";
  if (kind === "text") return String(value);
  const v = value as number;
  switch (kind) {
    case "price":
      return `$${v.toFixed(2)}`;
    case "pct":
      return `${(v * 100).toFixed(2)}%`;
    case "bps":
      return (v * 10000).toFixed(2);
    case "num":
      return v.toFixed(3);
    default:
      return String(v);
  }
}

interface ColStats {
  min: number;
  max: number;
  maxAbs: number;
}

const MAX_OPACITY = 0.5;

function cellBackground(
  value: number | string | null,
  col: Column,
  stats: ColStats | undefined,
): string | undefined {
  if (col.scale === "none" || typeof value !== "number" || !isFinite(value)) {
    return undefined;
  }
  if (!stats) return undefined;

  if (col.scale === "diverging") {
    if (stats.maxAbs === 0) return undefined;
    const t = Math.min(1, Math.abs(value) / stats.maxAbs);
    const alpha = (t * MAX_OPACITY).toFixed(3);
    return value >= 0
      ? `rgba(22, 163, 74, ${alpha})`
      : `rgba(220, 38, 38, ${alpha})`;
  }

  // sequential
  const range = stats.max - stats.min;
  if (range === 0) return undefined;
  const t = (value - stats.min) / range;
  const alpha = (t * MAX_OPACITY).toFixed(3);
  return `rgba(37, 99, 235, ${alpha})`;
}

export default function Securities() {
  const [dates, setDates] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [signals, setSignals] = useState<string[]>([]);
  const [rows, setRows] = useState<SecurityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sorts, setSorts] = useState<Sort[]>([{ key: "weight", dir: "desc" }]);

  // Load the list of available dates once, defaulting to the most recent.
  useEffect(() => {
    (async () => {
      try {
        const available = await getSecuritiesDates();
        setDates(available);
        if (available.length > 0) setSelectedDate(available[0]);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to fetch dates");
        setLoading(false);
      }
    })();
  }, []);

  const fetchData = useCallback(async () => {
    if (!selectedDate) return;
    try {
      setLoading(true);
      setError(null);
      const data = await getSecurities(selectedDate);
      setSignals(data.signals);
      setRows(data.rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch securities");
    } finally {
      setLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const columns = useMemo(
    () => buildColumns(rows, signals),
    [rows, signals],
  );

  const stats = useMemo(() => {
    const result: Record<string, ColStats> = {};
    for (const col of columns) {
      if (col.scale === "none") continue;
      let min = Infinity;
      let max = -Infinity;
      for (const row of rows) {
        const v = col.accessor(row);
        if (typeof v === "number" && isFinite(v)) {
          if (v < min) min = v;
          if (v > max) max = v;
        }
      }
      if (min !== Infinity) {
        result[col.key] = { min, max, maxAbs: Math.max(Math.abs(min), Math.abs(max)) };
      }
    }
    return result;
  }, [rows, columns]);

  const sortedRows = useMemo(() => {
    if (sorts.length === 0) return rows;
    const colByKey = new Map(columns.map((c) => [c.key, c]));
    const withSort = [...rows];
    withSort.sort((a, b) => {
      for (const sort of sorts) {
        const col = colByKey.get(sort.key);
        if (!col) continue;
        const av = col.accessor(a);
        const bv = col.accessor(b);
        // Nulls always sort to the bottom regardless of direction.
        const aNull = av == null;
        const bNull = bv == null;
        if (aNull && bNull) continue;
        if (aNull) return 1;
        if (bNull) return -1;
        let cmp: number;
        if (typeof av === "number" && typeof bv === "number") {
          cmp = av - bv;
        } else {
          cmp = String(av).localeCompare(String(bv));
        }
        if (cmp !== 0) return sort.dir === "asc" ? cmp : -cmp;
      }
      return 0;
    });
    return withSort;
  }, [rows, sorts, columns]);

  const handleSort = (key: string, additive: boolean) => {
    setSorts((prev) => {
      const existing = prev.find((s) => s.key === key);
      if (additive) {
        // Shift-click: build a multi-key sort, cycling asc → desc → removed.
        if (existing) {
          if (existing.dir === "asc") {
            return prev.map((s) => (s.key === key ? { ...s, dir: "desc" } : s));
          }
          return prev.filter((s) => s.key !== key);
        }
        return [...prev, { key, dir: "asc" }];
      }
      // Plain click: single-key sort, cycling asc → desc → cleared.
      if (existing && prev.length === 1) {
        if (existing.dir === "asc") return [{ key, dir: "desc" }];
        return [];
      }
      return [{ key, dir: "asc" }];
    });
  };

  const sortIndicator = (key: string) => {
    const idx = sorts.findIndex((s) => s.key === key);
    if (idx === -1) return null;
    const sort = sorts[idx];
    const arrow = sort.dir === "asc" ? "▲" : "▼";
    return (
      <span className="ml-1 text-[10px] whitespace-nowrap">
        {arrow}
        {sorts.length > 1 && (
          <sup className="ml-0.5 text-[9px]">{idx + 1}</sup>
        )}
      </span>
    );
  };

  return (
    <div className="flex items-start justify-center min-h-screen bg-background">
      <div className="w-full max-w-[1600px] px-3 sm:px-6 py-6 sm:py-12">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-4 sm:mb-6">
          <div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight font-mono">
              Universe
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground font-mono mt-1">
              {rows.length > 0 ? `${rows.length} securities` : "—"} · click a
              header to sort, shift-click to add a sort
            </p>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="date-select"
              className="text-xs sm:text-sm font-bold font-mono"
            >
              Date
            </label>
            <select
              id="date-select"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              disabled={loading || dates.length === 0}
              className="bg-white dark:bg-card text-foreground border-foreground font-bold font-mono text-xs sm:text-sm px-3 py-2 disabled:opacity-50"
              style={{ borderWidth: "3px" }}
            >
              {dates.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div
            className="border-foreground bg-red-500/10 text-foreground font-mono text-sm p-4 mb-4"
            style={{ borderWidth: "3px" }}
          >
            {error}
          </div>
        )}

        <div
          className="border-foreground overflow-x-auto"
          style={{ borderWidth: "3px" }}
        >
          <table className="w-full border-collapse text-xs sm:text-sm font-mono">
            <thead>
              <tr className="bg-foreground text-background">
                {columns.map((col, i) => (
                  <th
                    key={col.key}
                    onClick={(e) => handleSort(col.key, e.shiftKey)}
                    className={`px-2 sm:px-3 py-2 font-bold cursor-pointer select-none whitespace-nowrap ${
                      col.kind === "text" ? "text-left" : "text-right"
                    } ${
                      i === 0
                        ? "sticky left-0 z-20 bg-foreground"
                        : ""
                    }`}
                    title="Click to sort · Shift-click to add to multi-sort"
                  >
                    <span className="inline-flex items-center">
                      {col.short}
                      {sortIndicator(col.key)}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length}
                    className="px-3 py-10 text-center text-muted-foreground"
                  >
                    Loading…
                  </td>
                </tr>
              ) : (
                sortedRows.map((row) => (
                  <tr
                    key={row.ticker}
                    className="border-t border-foreground/20 hover:bg-foreground/5"
                  >
                    {columns.map((col, i) => {
                      const value = col.accessor(row);
                      const bg = cellBackground(value, col, stats[col.key]);
                      return (
                        <td
                          key={col.key}
                          className={`px-2 sm:px-3 py-1.5 whitespace-nowrap ${
                            col.kind === "text"
                              ? "text-left font-bold"
                              : "text-right tabular-nums"
                          } ${
                            i === 0
                              ? "sticky left-0 z-10 bg-background"
                              : ""
                          }`}
                          style={bg ? { backgroundColor: bg } : undefined}
                        >
                          {formatCell(value, col.kind)}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <p className="text-[10px] sm:text-xs text-muted-foreground font-mono mt-3">
          Returns are trailing (1/5/21 trading days). α shown in basis points.
          Idio vol and weight are daily / portfolio fractions.
        </p>
      </div>
    </div>
  );
}
