"use client";

import {
  BookOpen,
  BriefcaseBusiness,
  CreditCard,
  FileText,
  ListOrdered,
  Users,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { errorMessage } from "@/lib/api";
import { useAdminOverview } from "@/features/overview/api";

const money = (n: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n);

export default function OverviewCards() {
  const { data, isLoading, error } = useAdminOverview();
  if (error)
    return (
      <p role="alert" className="text-sm text-red-600">
        {errorMessage(error, "We couldn't load the overview.")}
      </p>
    );

  const cards = [
    { label: "Total Users", value: data?.users.total, icon: Users },
    {
      label: "Pending Assessments",
      value: data?.applications.pending,
      icon: FileText,
    },
    { label: "Courses", value: data?.training.courses, icon: BookOpen },
    {
      label: "Enrollments",
      value: data?.training.enrollments,
      icon: ListOrdered,
    },
    {
      label: "Active Projects",
      value: data?.engagements.active,
      icon: BriefcaseBusiness,
    },
    {
      label: "Total Revenue",
      value: data ? money(data.totalEarning) : undefined,
      icon: CreditCard,
    },
  ];

  return (
    <section
      aria-label="Platform overview"
      aria-busy={isLoading}
      className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6"
    >
      {cards.map(({ label, value, icon: Icon }) => (
        <Card
          key={label}
          className="gap-0 rounded-md border-0 bg-white p-3 text-[#003b3b] shadow-[0px_4px_6px_0px_#0000001A]"
        >
          <div className="mb-3 flex size-8 items-center justify-center rounded-sm bg-[#e8eeee]">
            <Icon
              className="size-[19px]"
              strokeWidth={1.7}
              aria-hidden="true"
            />
          </div>
          <p className="text-2xl leading-none font-semibold tracking-tight">
            {value ?? "—"}
          </p>
          <p className="mt-1.5 text-[10px] leading-4 text-[#7a7f7e]">{label}</p>
        </Card>
      ))}
    </section>
  );
}
