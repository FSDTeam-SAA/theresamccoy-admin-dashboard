"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import Pagenation from "@/components/pagenation/Pagenation";
import { Input } from "@/components/ui/input";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { Pill, StatusTabs, Table, muted, td } from "@/features/marketplace/ui";
import { PAGE_SIZE, usePayments } from "./api";

const TABS = ["all", "completed", "pending", "failed", "refunded"] as const;
const usd = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    n,
  );

/** Subscription payments. Placement fees are tracked per contract under Contracts & Projects. */
export default function PaymentList() {
  const [tab, setTab] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const term = useDebouncedValue(search.trim(), 350);
  const { data, isLoading, error } = usePayments(
    tab === "all" ? undefined : tab,
    term,
    page,
  );
  const rows = data?.data ?? [];

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StatusTabs
          tabs={TABS}
          value={tab}
          onChange={(v) => {
            setTab(v);
            setPage(1);
          }}
        />
        <div className="relative w-full sm:w-72">
          <Search
            className="absolute top-3 left-3 size-4 text-[#718589]"
            aria-hidden="true"
          />
          <Input
            aria-label="Search payments"
            placeholder="Search by name or email"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="h-10 border-[#CDDCDA] pl-9"
          />
        </div>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage(error, "We couldn't load payments.")}
        </p>
      ) : (
        <Table
          heads={["User", "Plan", "Amount", "Type", "Date", "Status"]}
          colSpan={6}
          loading={isLoading}
          empty={!isLoading && rows.length === 0}
        >
          {rows.map((p) => (
            <tr
              key={p._id}
              className="border-t border-[#EDF0EF] hover:bg-[#FAFCFB]"
            >
              <td className={td}>
                {[p.user?.firstName, p.user?.lastName]
                  .filter(Boolean)
                  .join(" ") || "—"}
                <p className="text-[11px] text-[#718589]">{p.user?.email}</p>
              </td>
              <td className={muted}>{p.subscribe?.planName ?? "—"}</td>
              <td className={td}>{usd(p.amount)}</td>
              <td className={muted}>{p.paymentType ?? "—"}</td>
              <td className={muted}>{formatDate(p.createdAt)}</td>
              <td className="px-4 py-3.5">
                <Pill value={p.status} />
              </td>
            </tr>
          ))}
        </Table>
      )}
      <Pagenation
        currentPage={page}
        totalItems={data?.meta?.total ?? rows.length}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
    </section>
  );
}
