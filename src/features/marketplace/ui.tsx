import { cn } from "@/lib/utils";

const TONES: Record<string, string> = {
  pending: "border-amber-300 bg-amber-50 text-amber-700",
  scheduled: "border-sky-300 bg-sky-50 text-sky-700",
  accepted: "border-green-300 bg-green-50 text-green-700",
  completed: "border-green-300 bg-green-50 text-green-700",
  active: "border-green-300 bg-green-50 text-green-700",
  rejected: "border-red-300 bg-red-50 text-red-600",
  cancelled: "border-red-300 bg-red-50 text-red-600",
  contacted: "border-sky-300 bg-sky-50 text-sky-700",
  bookkeeper_signed: "border-sky-300 bg-sky-50 text-sky-700",
  awaiting_payment: "border-amber-300 bg-amber-50 text-amber-700",
};

export const Pill = ({ value }: { value: string }) => (
  <span
    className={cn(
      "rounded-full border px-2 py-1 text-[11px] capitalize",
      TONES[value] ?? "border-slate-300 bg-slate-50 text-slate-600",
    )}
  >
    {value.replace(/_/g, " ")}
  </span>
);

export function Table({
  heads,
  children,
  empty,
  loading,
  colSpan,
}: {
  heads: string[];
  children: React.ReactNode;
  empty?: boolean;
  loading?: boolean;
  colSpan: number;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-[#E3EAE7] bg-white">
      <table className="w-full min-w-[800px] text-left text-[13px]">
        <thead className="bg-[#E8EEEE] text-xs text-[#354440]">
          <tr>
            {heads.map((h) => (
              <th key={h} className="px-4 py-3.5 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {children}
          {loading && (
            <tr>
              <td colSpan={colSpan} className="p-12 text-center text-[#718589]">
                Loading…
              </td>
            </tr>
          )}
          {!loading && empty && (
            <tr>
              <td colSpan={colSpan} className="p-12 text-center text-[#718589]">
                Nothing here yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export const td = "px-4 py-3.5 text-[#153237]";
export const muted = "px-4 py-3.5 text-[#718589]";

export function StatusTabs({
  tabs,
  value,
  onChange,
}: {
  tabs: readonly string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Filter by status"
      className="flex flex-wrap gap-2"
    >
      {tabs.map((t) => (
        <button
          key={t}
          role="tab"
          aria-selected={value === t}
          onClick={() => onChange(t)}
          className={cn(
            "cursor-pointer rounded-full border px-3 py-1.5 text-xs capitalize",
            value === t
              ? "border-[#003B3B] bg-[#003B3B] text-white"
              : "border-[#CDDCDA] text-[#245858] hover:bg-[#E8EEEE]",
          )}
        >
          {t}
        </button>
      ))}
    </div>
  );
}
