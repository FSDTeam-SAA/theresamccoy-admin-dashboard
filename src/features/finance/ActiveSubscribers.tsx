"use client";

import { errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { Table, muted, td } from "@/features/marketplace/ui";
import { useActiveSubscribers } from "./api";

/** Everyone whose subscription purchase is currently active, soonest to lapse first. */
export default function ActiveSubscribers() {
  const { data, isLoading, error } = useActiveSubscribers();
  const rows = data ?? [];

  return (
    <section className="space-y-5">
      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage(error, "We couldn't load active subscribers.")}
        </p>
      ) : (
        <Table
          heads={["Name", "Email", "Role", "Plan", "Expires"]}
          colSpan={5}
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
              </td>
              <td className={muted}>{p.user?.email ?? "—"}</td>
              <td className={`${muted} capitalize`}>{p.user?.role ?? "—"}</td>
              <td className={td}>{p.subscribe?.planName ?? "—"}</td>
              <td className={muted}>
                {p.expiresAt ? formatDate(p.expiresAt) : "Never"}
              </td>
            </tr>
          ))}
        </Table>
      )}
    </section>
  );
}
