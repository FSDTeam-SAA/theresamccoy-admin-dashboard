import { cn } from "@/lib/utils";

export type ReviewStatus = "pending" | "approved" | "rejected";

const styles: Record<ReviewStatus, string> = {
  pending: "border-[#D4BD7F] bg-[#FFF3C4] text-[#96742A]",
  approved: "border-[#A0CE97] bg-[#EFFFEB] text-[#328335]",
  rejected: "border-[#FF9F94] bg-[#FFE0DA] text-[#F04438]",
};

export function ReviewStatusBadge({ status }: { status: ReviewStatus }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full border px-2 py-0.5 text-[10px] capitalize leading-4",
        styles[status] ?? styles.pending,
      )}
    >
      {status}
    </span>
  );
}

export const reviewTabs: { label: string; status?: ReviewStatus }[] = [
  { label: "Pending", status: "pending" },
  { label: "Approved", status: "approved" },
  { label: "Rejected", status: "rejected" },
  { label: "All" },
];
