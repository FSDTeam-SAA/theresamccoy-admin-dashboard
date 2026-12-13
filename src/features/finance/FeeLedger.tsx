"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Pill, Table, muted, td } from "@/features/marketplace/ui";
import { downloadFile, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useFees, type FeeFilters, type FeeRow } from "./api";

const STATUSES = ["all", "unpaid", "paid", "refunded"] as const;
const ROW_CAP = 1000;
const usd = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    n,
  );

/** The API's `to` is exclusive, so the chosen end date is sent as the next day. */
export function nextDay(date: string) {
  const d = new Date(`${date}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function feeTotals(rows: FeeRow[]) {
  const sum = (f: (r: FeeRow) => number) =>
    Math.round(rows.reduce((n, r) => n + f(r), 0) * 100) / 100;
  return {
    collected: sum((r) => (r.paymentStatus === "paid" ? r.platformFee : 0)),
    refunded: sum((r) => r.refundedFee),
    unpaid: sum((r) => (r.paymentStatus === "unpaid" ? r.platformFee : 0)),
    count: rows.length,
  };
}

/** Commission and broker-fee ledger: every engagement with the fee it earned. */
export default function FeeLedger() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("all");
  const [busy, setBusy] = useState(false);
  const filters: FeeFilters = {
    from: from || undefined,
    to: to ? nextDay(to) : undefined,
    paymentStatus: status === "all" ? undefined : status,
  };
  const { data, isLoading, error } = useFees(filters);
  const rows = data ?? [];
  const totals = feeTotals(rows);

  const exportCsv = async () => {
    setBusy(true);
    try {
      await downloadFile("/analytics/fees", "fees-report.csv", {
        format: "csv",
        ...filters,
      });
    } catch (e) {
      toast.error(errorMessage(e, "Could not download the ledger."));
    } finally {
      setBusy(false);
    }
  };

  const cards = [
    ["Fees collected", usd(totals.collected)],
    ["Refunded", usd(totals.refunded)],
    ["Unpaid", usd(totals.unpaid)],
    ["Engagements", String(totals.count)],
  ];

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <label className="block text-xs">
            Signed from
            <Input
              type="date"
              value={from}
              max={to || undefined}
              onChange={(e) => setFrom(e.target.value)}
              className="mt-1 h-10 w-44 border-[#CDDCDA]"
            />
          </label>
          <label className="block text-xs">
            Signed to
            <Input
              type="date"
              value={to}
              min={from || undefined}
              onChange={(e) => setTo(e.target.value)}
              className="mt-1 h-10 w-44 border-[#CDDCDA]"
            />
          </label>
          <label className="block text-xs">
            Payment status
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as typeof status)}
              className="mt-1 h-10 w-40 rounded-md border border-[#CDDCDA] bg-white px-2 text-sm capitalize"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        </div>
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
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(([label, value]) => (
          <div
            key={label}
            className="rounded-lg border border-[#E3EAE7] bg-white p-4"
          >
            <dt className="text-xs text-[#718589]">{label}</dt>
            <dd className="text-xl font-semibold text-[#153237]">{value}</dd>
          </div>
        ))}
      </dl>
      {rows.length >= ROW_CAP && (
        <p className="text-xs text-[#718589]">
          Showing the newest {ROW_CAP} engagements; narrow the dates to see the
          rest. Totals cover only the rows shown.
        </p>
      )}
      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage(error, "We couldn't load the fee ledger.")}
        </p>
      ) : (
        <Table
          heads={[
            "Project",
            "Business",
            "Bookkeeper",
            "Project value",
            "Fee",
            "Fee %",
            "Signed",
            "Paid",
            "Refunded",
            "Status",
          ]}
          colSpan={10}
          loading={isLoading}
          empty={!isLoading && rows.length === 0}
        >
          {rows.map((r) => (
            <tr
              key={r.engagementId}
              className="border-t border-[#EDF0EF] hover:bg-[#FAFCFB]"
            >
              <td className={td}>{r.project || "Untitled"}</td>
              <td className={td}>{r.business}</td>
              <td className={td}>{r.bookkeeper}</td>
              <td className={muted}>{usd(r.projectValue)}</td>
              <td className={td}>{usd(r.platformFee)}</td>
              <td className={muted}>
                {r.feePercent === null ? "—" : `${r.feePercent}%`}
              </td>
              <td className={muted}>{formatDate(r.signedAt ?? undefined)}</td>
              <td className={muted}>{formatDate(r.paidAt ?? undefined)}</td>
              <td className={muted}>
                {r.refundedFee ? usd(r.refundedFee) : "—"}
              </td>
              <td className="px-4 py-3.5">
                <Pill value={r.paymentStatus} />
              </td>
            </tr>
          ))}
        </Table>
      )}
    </section>
  );
}
