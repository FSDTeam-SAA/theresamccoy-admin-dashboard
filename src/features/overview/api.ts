"use client";

import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";

export type AdminOverview = {
  users: {
    total: number;
    active: number;
    suspended: number;
    bookkeepers: number;
    businesses: number;
    admins: number;
  };
  applications: { total: number; pending: number };
  training: { courses: number; enrollments: number };
  engagements: { total: number; active: number };
  requests: { total: number; pending: number };
  reviews: number;
  subscriptionEarnings: number;
  placementFees: number;
  totalEarning: number;
  recentApplications: {
    _id: string;
    candidateName?: string;
    positionName?: string;
    status: string;
    score?: number;
    submittedAt?: string | null;
  }[];
};

export type RevenueChart = {
  year: number;
  summary: { totalRevenue: number };
  chartData: {
    month: string;
    totalRevenue: number;
    subscriptionRevenue: number;
    placementFeeRevenue: number;
  }[];
};

export function useAdminOverview() {
  return useQuery({
    queryKey: ["admin", "overview"],
    queryFn: async () =>
      (await apiRequest<AdminOverview>("/dashboard/overview")).data,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });
}

export function useRevenueChart(year: number) {
  return useQuery({
    queryKey: ["admin", "revenue-chart", year],
    queryFn: async () =>
      (await apiRequest<RevenueChart>("/dashboard/chart", { query: { year } }))
        .data,
  });
}
