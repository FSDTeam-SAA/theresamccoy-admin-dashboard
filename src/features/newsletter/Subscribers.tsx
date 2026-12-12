"use client";

import { useState } from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Download, Trash2 } from "lucide-react";
import { toast } from "sonner";
import DeleteModal from "@/components/deleteModal/DeleteModal";
import Pagenation from "@/components/pagenation/Pagenation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Pill, StatusTabs, Table, muted, td } from "@/features/marketplace/ui";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { apiRequest, downloadFile, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";

type Subscriber = {
  _id: string;
  email: string;
  status: "pending" | "confirmed" | "unsubscribed";
  confirmedAt?: string;
  createdAt?: string;
};
const TABS = ["confirmed", "pending", "unsubscribed", "all"] as const;
const PAGE_SIZE = 20;

export default function Subscribers() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<string>("confirmed");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [deleting, setDeleting] = useState<Subscriber | null>(null);
  const term = useDebouncedValue(search.trim(), 350);
  const status = tab === "all" ? undefined : tab;
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "subscribers", status, term, page],
    queryFn: () =>
      apiRequest<Subscriber[]>("/newsletter/subscribers", {
        query: { status, q: term || undefined, page, limit: PAGE_SIZE },
      }),
    placeholderData: keepPreviousData,
  });
  const remove = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/newsletter/subscribers/${id}`, { method: "DELETE" }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["admin", "subscribers"] }),
  });
  const rows = data?.data ?? [];

  const exportCsv = async () => {
    try {
      await downloadFile(
        "/newsletter/subscribers/export",
        "newsletter-subscribers.csv",
        { status: status ?? "confirmed" },
      );
    } catch (e) {
      toast.error(errorMessage(e, "Could not export subscribers."));
    }
  };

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
        <div className="flex items-center gap-2">
          <Input
            aria-label="Search subscribers"
            placeholder="Search email"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="h-10 w-56 border-[#CDDCDA]"
          />
          <Button
            variant="outline"
            onClick={() => void exportCsv()}
            className="cursor-pointer"
          >
            <Download className="size-4" aria-hidden="true" />
            Export CSV
          </Button>
        </div>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage(error, "We couldn't load subscribers.")}
        </p>
      ) : (
        <Table
          heads={["Email", "Status", "Subscribed", ""]}
          colSpan={4}
          loading={isLoading}
          empty={!isLoading && rows.length === 0}
        >
          {rows.map((s) => (
            <tr
              key={s._id}
              className="border-t border-[#EDF0EF] hover:bg-[#FAFCFB]"
            >
              <td className={td}>{s.email}</td>
              <td className="px-4 py-3.5">
                <Pill
                  value={
                    s.status === "confirmed"
                      ? "completed"
                      : s.status === "pending"
                        ? "pending"
                        : "cancelled"
                  }
                />
                <span className="sr-only">{s.status}</span>
              </td>
              <td className={muted}>
                {formatDate(s.confirmedAt ?? s.createdAt)}
              </td>
              <td className="px-4 py-3.5">
                <button
                  type="button"
                  aria-label={`Delete ${s.email}`}
                  onClick={() => setDeleting(s)}
                  className="flex size-8 cursor-pointer items-center justify-center rounded-md border border-red-200 bg-red-50 text-red-600"
                >
                  <Trash2 className="size-4" />
                </button>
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
      <DeleteModal
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this subscriber?"
        description={`${deleting?.email ?? ""} will be removed. They can subscribe again later.`}
        onConfirm={async () => {
          if (deleting) {
            await remove.mutateAsync(deleting._id);
            toast.success("Subscriber deleted");
          }
        }}
      />
    </section>
  );
}
