"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import DeleteModal from "@/components/deleteModal/DeleteModal";
import Pagenation from "@/components/pagenation/Pagenation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Pill, StatusTabs, Table, muted, td } from "@/features/marketplace/ui";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { apiRequest, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";

type Row = {
  _id: string;
  status: "Given" | "Pending" | "Not Given";
  certificateID: string | null;
  issueDate: string | null;
  completionDate: string | null;
  bookkeeperId: {
    _id: string;
    firstName?: string;
    lastName?: string;
    email?: string;
  };
  courseId: { _id: string; name?: string };
};

const PAGE_SIZE = 10;
const TABS = ["all", "pending", "given", "not given"] as const;

/** One row per enrollment: completed courses show as Pending until a certificate exists. */
export default function CertificateList() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<string>("pending");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [revoking, setRevoking] = useState<Row | null>(null);
  const term = useDebouncedValue(search.trim(), 350);
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "certificates", term, page],
    queryFn: () =>
      apiRequest<Row[]>("/certificate", {
        query: { searchTerm: term || undefined, page, limit: 100 },
      }),
    placeholderData: keepPreviousData,
  });
  const issue = useMutation({
    mutationFn: (r: Row) =>
      apiRequest("/certificate", {
        method: "POST",
        body: { bookkeeperId: r.bookkeeperId._id, courseId: r.courseId._id },
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["admin", "certificates"] }),
  });
  const revoke = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/certificate/${id}`, { method: "DELETE" }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["admin", "certificates"] }),
  });

  const all = data?.data ?? [];
  const filtered = all.filter(
    (r) => tab === "all" || r.status.toLowerCase() === tab,
  );
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const onIssue = async (r: Row) => {
    try {
      await issue.mutateAsync(r);
      toast.success("Certificate issued");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <section className="space-y-5">
      <p className="text-sm text-[#718589]">
        Certificates are issued automatically when a bookkeeper completes a
        course. Use this list for older completions or to revoke one.
      </p>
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
            aria-label="Search certificates"
            placeholder="Search bookkeeper, course or ID"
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
          {errorMessage(error, "We couldn't load certificates.")}
        </p>
      ) : (
        <Table
          heads={[
            "Bookkeeper",
            "Course",
            "Completed",
            "Certificate ID",
            "Status",
            "Action",
          ]}
          colSpan={6}
          loading={isLoading}
          empty={!isLoading && rows.length === 0}
        >
          {rows.map((r) => (
            <tr
              key={r._id}
              className="border-t border-[#EDF0EF] hover:bg-[#FAFCFB]"
            >
              <td className={td}>
                {[r.bookkeeperId.firstName, r.bookkeeperId.lastName]
                  .filter(Boolean)
                  .join(" ")}
                <p className="text-[11px] text-[#718589]">
                  {r.bookkeeperId.email}
                </p>
              </td>
              <td className={td}>{r.courseId.name}</td>
              <td className={muted}>
                {r.completionDate ? formatDate(r.completionDate) : "—"}
              </td>
              <td className={muted}>{r.certificateID ?? "—"}</td>
              <td className="px-4 py-3.5">
                <Pill
                  value={
                    r.status === "Given"
                      ? "completed"
                      : r.status === "Pending"
                        ? "pending"
                        : "cancelled"
                  }
                />
                <span className="sr-only">{r.status}</span>
              </td>
              <td className="px-4 py-3.5">
                {r.status === "Pending" && (
                  <Button
                    size="sm"
                    disabled={issue.isPending}
                    onClick={() => void onIssue(r)}
                    className="cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D]"
                  >
                    Issue certificate
                  </Button>
                )}
                {r.status === "Given" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setRevoking(r)}
                    className="cursor-pointer border-red-300 text-red-600"
                  >
                    Revoke
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}
      <Pagenation
        currentPage={page}
        totalItems={filtered.length}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
      <DeleteModal
        open={!!revoking}
        onOpenChange={(o) => !o && setRevoking(null)}
        title="Revoke this certificate?"
        confirmLabel="Revoke"
        description={`${revoking?.certificateID ?? "This certificate"} will stop verifying publicly and disappear from the bookkeeper's account.`}
        onConfirm={async () => {
          if (revoking) {
            await revoke.mutateAsync(revoking._id);
            toast.success("Certificate revoked");
          }
        }}
      />
    </section>
  );
}
