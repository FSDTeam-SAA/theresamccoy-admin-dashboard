"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/payments", label: "Payments" },
  { href: "/payments/active", label: "Active subscribers" },
  { href: "/payments/fees", label: "Fee ledger" },
];

/** Links between the payments pages. */
export default function PaymentsNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Payments sections" className="mb-5 flex flex-wrap gap-2">
      {LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={pathname === l.href ? "page" : undefined}
          className={cn(
            "rounded-full border px-3 py-1.5 text-xs",
            pathname === l.href
              ? "border-[#003B3B] bg-[#003B3B] text-white"
              : "border-[#CDDCDA] text-[#245858] hover:bg-[#E8EEEE]",
          )}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
