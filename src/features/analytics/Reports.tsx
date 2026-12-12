"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { StatusTabs, Table, td } from "@/features/marketplace/ui";
import { apiRequest, downloadFile, errorMessage } from "@/lib/api";

const REPORTS = ["funnel", "revenue", "training", "assessments"] as const;
type Report = (typeof REPORTS)[number];
type Row = Record<string, string | number | null>;

const DESCRIPTIONS: Record<Report, string> = {
  funnel: "How bookkeepers move from sign-up to a completed project.",
  revenue: "Monthly subscription and placement-fee revenue, net of refunds.",
  training: "Enrollment, completion and quiz results per course.",
  assessments: "Submissions, outcomes and score spread per assessment.",
};

const label = (key: string) =>
  key.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
const fmt = (key: string, v: string | number | null) => {
  if (v === null || v === undefined) return "—";
  if (typeof v === "number" && /percent|rate/i.test(key)) return `${v}%`;
  if (typeof v === "number" && /revenue|fees|subscriptions/i.test(key))
    return `$${v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return String(v);
};

export default function Reports() {
  const [report, setReport] = useState<Report>("funnel");
  const [year, setYear] = useState(new Date().getFullYear());
  const [busy, setBusy] = useState(false);
  const query = { year: report === "revenue" ? year : undefined };
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "analytics", report, query.year],
    queryFn: async () =>
      (await apiRequest<Row[]>(`/analytics/${report}`, { query })).data,
  });
  const rows = data ?? [];
  const columns = rows.length ? Object.keys(rows[0]) : [];

  const exportCsv = async () => {
    setBusy(true);
    try {
      await downloadFile(`/analytics/${report}`, `${report}-report.csv`, {
        format: "csv",
        ...query,
      });
    } catch (e) {
      toast.error(errorMessage(e, "Could not download the report."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StatusTabs
          tabs={REPORTS}
          value={report}
          onChange={(v) => setReport(v as Report)}
        />
        <Button
          variant="outline"
          disabled={busy || !rows.length}
          onClick={() => void exportCsv()}
          className="cursor-pointer"
        >
          <Download className="size-4" aria-hidden="true" />
          {busy ? "Preparing…" : "Download CSV"}
        </Button>
      </div>
      <p className="text-sm text-[#718589]">{DESCRIPTIONS[report]}</p>
      {report === "revenue" && (
        <div className="flex items-center gap-2 text-sm">
          <Button
            variant="ghost"
            size="sm"
            aria-label="Previous year"
            onClick={() => setYear((y) => y - 1)}
          >
            ‹
          </Button>
          <span aria-live="polite">{year}</span>
          <Button
            variant="ghost"
            size="sm"
            aria-label="Next year"
            disabled={year >= new Date().getFullYear()}
            onClick={() => setYear((y) => y + 1)}
          >
            ›
          </Button>
        </div>
      )}
      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage(error, "We couldn't build this report.")}
        </p>
      ) : (
        <Table
          heads={columns.map(label)}
          colSpan={Math.max(columns.length, 1)}
          loading={isLoading}
          empty={!isLoading && rows.length === 0}
        >
          {rows.map((r, i) => (
            <tr
              key={i}
              className="border-t border-[#EDF0EF] hover:bg-[#FAFCFB]"
            >
              {columns.map((c) => (
                <td key={c} className={td}>
                  {fmt(c, r[c])}
                </td>
              ))}
            </tr>
          ))}
        </Table>
      )}
    </section>
  );
}
