"use client";

import type { ReactNode } from "react";
import { Eye, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Pagenation from "@/components/pagenation/Pagenation";
import { cn } from "@/lib/utils";
import { reviewTabs, type ReviewStatus } from "./review-status";

export type ReviewColumn<T> = {
  heading: string;
  cell: (row: T) => ReactNode;
  center?: boolean;
};

/** Status tabs, search, a paged table and a "view" action per row. */
export function ReviewTable<T>({
  label,
  rows,
  rowKey,
  rowName,
  columns,
  status,
  onStatusChange,
  search,
  onSearchChange,
  page,
  pageSize,
  total,
  onPageChange,
  loading,
  error,
  onView,
}: {
  label: string;
  rows: T[];
  rowKey: (row: T) => string;
  rowName: (row: T) => string;
  columns: ReviewColumn<T>[];
  status?: ReviewStatus;
  onStatusChange: (status?: ReviewStatus) => void;
  search: string;
  onSearchChange: (value: string) => void;
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  loading: boolean;
  error?: string;
  onView: (row: T) => void;
}) {
  return (
    <section aria-label={label} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="group"
          aria-label="Filter by review status"
          className="flex w-fit max-w-full overflow-x-auto border-b border-[#D6E0DD]"
        >
          {reviewTabs.map((tab) => (
            <button
              key={tab.label}
              type="button"
              aria-pressed={status === tab.status}
              onClick={() => onStatusChange(tab.status)}
              className={cn(
                "cursor-pointer whitespace-nowrap border-b-2 border-transparent px-4 py-3.5 text-xs text-[#7A8C94] transition-colors hover:text-[#003B3B]",
                status === tab.status &&
                  "border-[#245858] font-semibold text-[#003B3B]",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:ml-auto sm:w-72 lg:w-80">
          <Search
            aria-hidden="true"
            className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#647478]"
          />
          <Input
            aria-label={`Search ${label.toLowerCase()}`}
            placeholder="Search"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            className="h-11 rounded-lg border-[#CDDCDA] bg-transparent pl-9 text-sm placeholder:text-[#647478] focus-visible:ring-[#7FA6A3]/30"
          />
        </div>
      </div>
      <div
        className="overflow-x-auto rounded-lg border border-[#E3EAE7] bg-white"
        aria-busy={loading}
      >
        <table className="w-full min-w-[800px] text-left text-[13px]">
          <thead className="bg-[#E8EEEE] text-xs text-[#354440]">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.heading}
                  scope="col"
                  className={cn(
                    "px-4 py-3.5 font-medium",
                    column.center && "text-center",
                  )}
                >
                  {column.heading}
                </th>
              ))}
              <th scope="col" className="px-4 py-3.5 text-center font-medium">
                Action
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                className="border-t border-[#EDF0EF] hover:bg-[#FAFCFB]"
              >
                {columns.map((column) => (
                  <td
                    key={column.heading}
                    className={cn(
                      "px-4 py-3.5 text-[#7A8C94]",
                      column.center && "text-center",
                    )}
                  >
                    {column.cell(row)}
                  </td>
                ))}
                <td className="px-4 py-3.5 text-center">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="size-9 cursor-pointer rounded-md border border-[#C8DCD6] bg-[#EDF5F2] text-[#00504D] hover:border-[#7FA6A3] hover:bg-[#DDEAE6]"
                    title="Review"
                    aria-label={`Review ${rowName(row)}`}
                    onClick={() => onView(row)}
                  >
                    <Eye className="size-4" />
                  </Button>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td
                  colSpan={columns.length + 1}
                  className="px-4 py-14 text-center text-[#718589]"
                >
                  {loading
                    ? "Loading…"
                    : (error ?? "Nothing to show for this filter.")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagenation
        currentPage={page}
        totalItems={total}
        pageSize={pageSize}
        onPageChange={onPageChange}
      />
    </section>
  );
}
