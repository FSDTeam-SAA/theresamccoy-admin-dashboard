"use client";

import { useState } from "react";
import { Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import DeleteModal from "@/components/deleteModal/DeleteModal";
import Pagenation from "@/components/pagenation/Pagenation";
import { Input } from "@/components/ui/input";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { PAGE_SIZE, useDeleteInquiry, useInquiries, type Inquiry } from "./api";

/** Messages from the website's contact form. */
export default function InquiryList() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [deleting, setDeleting] = useState<Inquiry | null>(null);
  const term = useDebouncedValue(search.trim(), 350);
  const { data, isLoading, error } = useInquiries(term, page);
  const remove = useDeleteInquiry();
  const rows = data?.data ?? [];

  return (
    <section className="space-y-5">
      <div className="relative w-full sm:w-80">
        <Search
          className="absolute top-3 left-3 size-4 text-[#718589]"
          aria-hidden="true"
        />
        <Input
          aria-label="Search inquiries"
          placeholder="Search name, email or message"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="h-10 border-[#CDDCDA] pl-9"
        />
      </div>
      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage(error, "We couldn't load inquiries.")}
        </p>
      ) : isLoading ? (
        <p className="text-sm text-[#718589]">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="rounded-lg bg-white p-8 text-center text-sm text-[#718589]">
          No inquiries.
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map((i) => (
            <li
              key={i._id}
              className="rounded-lg border border-[#E3EAE7] bg-white p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-[#153237]">
                    {i.fullName}
                  </p>
                  <p className="text-xs text-[#718589]">
                    <a className="underline" href={`mailto:${i.email}`}>
                      {i.email}
                    </a>
                    {i.phoneNumber ? ` · ${i.phoneNumber}` : ""} ·{" "}
                    {formatDate(i.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Delete inquiry from ${i.fullName}`}
                  onClick={() => setDeleting(i)}
                  className="flex size-8 cursor-pointer items-center justify-center rounded-md border border-red-200 bg-red-50 text-red-600"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
              <p className="mt-2 text-sm whitespace-pre-wrap text-[#354440]">
                {i.message}
              </p>
            </li>
          ))}
        </ul>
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
        title="Delete this inquiry?"
        description="The message will be permanently removed."
        onConfirm={async () => {
          if (deleting) {
            await remove.mutateAsync(deleting._id);
            toast.success("Inquiry deleted");
          }
        }}
      />
    </section>
  );
}
