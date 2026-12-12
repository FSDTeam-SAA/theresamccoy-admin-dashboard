"use client";

import Link from "next/link";
import { errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { personName, useAdminEngagements } from "./api";
import { Pill } from "./ui";

const money = (c?: number) =>
  typeof c === "number" ? `$${(c / 100).toFixed(2)}` : "—";

/** Read-only project overview for support and finance follow-up. */
export default function EngagementDetail({ id }: { id: string }) {
  const { data, isLoading, error } = useAdminEngagements();
  if (isLoading) return <p className="text-sm text-[#718589]">Loading…</p>;
  const e = data?.find((x) => x._id === id);
  if (error || !e)
    return (
      <p role="alert" className="text-sm text-red-600">
        {errorMessage(error, "We couldn't find that engagement.")}
      </p>
    );
  return (
    <div className="space-y-5">
      <Link href="/engagements" className="text-sm text-[#245858] underline">
        ← Back to engagements
      </Link>
      <header className="space-y-2 rounded-lg border border-[#E3EAE7] bg-white p-4">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-lg font-semibold text-[#153237]">
            {e.projectTitle ?? "Untitled project"}
          </h1>
          <Pill value={e.status} />
        </div>
        <p className="text-sm text-[#354440] whitespace-pre-line">
          {e.projectDetails}
        </p>
        <dl className="grid grid-cols-2 gap-4 pt-2 text-xs sm:grid-cols-4">
          <div>
            <dt className="text-[#718589]">Business</dt>
            <dd className="text-sm">{personName(e.businessId)}</dd>
          </div>
          <div>
            <dt className="text-[#718589]">Bookkeeper</dt>
            <dd className="text-sm">{personName(e.bookkeeperId)}</dd>
          </div>
          <div>
            <dt className="text-[#718589]">Value</dt>
            <dd className="text-sm">{money(e.projectValueCents)}</dd>
          </div>
          <div>
            <dt className="text-[#718589]">Platform fee ({e.paymentStatus})</dt>
            <dd className="text-sm">{money(e.platformFeeCents)}</dd>
          </div>
          <div>
            <dt className="text-[#718589]">Created</dt>
            <dd className="text-sm">{formatDate(e.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-[#718589]">Deadline</dt>
            <dd className="text-sm">
              {e.deadline ? formatDate(e.deadline) : "—"}
            </dd>
          </div>
        </dl>
      </header>
      <section className="space-y-2 rounded-lg border border-[#E3EAE7] bg-white p-4">
        <h2 className="text-sm font-semibold text-[#153237]">Milestones</h2>
        {e.milestones?.length ? (
          <ul className="divide-y divide-[#EDF0EF] text-sm">
            {e.milestones.map((m) => (
              <li
                key={m._id}
                className="flex items-center justify-between py-2"
              >
                <span>
                  {m.title}
                  {m.dueDate ? ` · due ${formatDate(m.dueDate)}` : ""}
                </span>
                <Pill value={m.status} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-[#718589]">No milestones yet.</p>
        )}
      </section>
    </div>
  );
}
