"use client";

import { Table, muted, td } from "@/features/marketplace/ui";
import { errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useEnrollments } from "./api";

export default function Enrollments() {
  const { data, isLoading, error } = useEnrollments();
  const rows = data ?? [];
  if (error)
    return (
      <p role="alert" className="text-sm text-red-600">
        {errorMessage(error, "We couldn't load enrollments.")}
      </p>
    );
  return (
    <Table
      heads={["Bookkeeper", "Course", "Enrolled"]}
      colSpan={3}
      loading={isLoading}
      empty={!isLoading && rows.length === 0}
    >
      {rows.map((e) => (
        <tr
          key={e._id}
          className="border-t border-[#EDF0EF] hover:bg-[#FAFCFB]"
        >
          <td className={td}>
            {[e.userId?.firstName, e.userId?.lastName]
              .filter(Boolean)
              .join(" ") || "—"}
            <p className="text-[11px] text-[#718589]">{e.userId?.email}</p>
          </td>
          <td className={td}>{e.courseId?.name ?? "—"}</td>
          <td className={muted}>{formatDate(e.createdAt)}</td>
        </tr>
      ))}
    </Table>
  );
}
