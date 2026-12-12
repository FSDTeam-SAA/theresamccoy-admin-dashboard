"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { errorMessage } from "@/lib/api";
import { useRevenueChart } from "@/features/overview/api";

const money = (n: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n);

/** Monthly revenue: subscriptions plus placement (broker) fees. */
export default function PlatformActivity() {
  const [year, setYear] = useState(new Date().getFullYear());
  const { data, isLoading, error } = useRevenueChart(year);

  return (
    <Card className="gap-2 rounded-md border-0 bg-white px-3 pt-4 pb-3 shadow-[0px_4px_6px_0px_#0000001A]">
      <div className="flex items-center justify-between gap-3 px-1">
        <div>
          <h2 className="text-lg font-semibold text-[#171c1b]">Revenue</h2>
          {data && (
            <p className="text-xs text-[#7e9094]">
              {year} total: {money(data.summary.totalRevenue)}
            </p>
          )}
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            aria-label="Previous year"
            onClick={() => setYear((y) => y - 1)}
            className="h-6 cursor-pointer px-2 text-xs"
          >
            ‹
          </Button>
          <span className="w-10 text-center text-xs" aria-live="polite">
            {year}
          </span>
          <Button
            variant="ghost"
            size="sm"
            aria-label="Next year"
            disabled={year >= new Date().getFullYear()}
            onClick={() => setYear((y) => y + 1)}
            className="h-6 cursor-pointer px-2 text-xs"
          >
            ›
          </Button>
        </div>
      </div>
      {error ? (
        <p role="alert" className="p-4 text-sm text-red-600">
          {errorMessage(error, "We couldn't load the revenue chart.")}
        </p>
      ) : isLoading ? (
        <p className="p-4 text-sm text-[#7e9094]">Loading chart…</p>
      ) : (
        <ChartContainer
          config={{
            subscriptionRevenue: { label: "Subscriptions", color: "#0dce69" },
            placementFeeRevenue: { label: "Placement fees", color: "#003b37" },
          }}
          className="aspect-auto h-[300px] w-full"
          aria-label={`Monthly revenue for ${year}`}
        >
          <BarChart
            accessibilityLayer
            data={data?.chartData ?? []}
            margin={{ top: 4, right: 3, bottom: 0, left: -10 }}
          >
            <CartesianGrid
              stroke="#e8eeee"
              strokeDasharray="2 4"
              vertical={false}
            />
            <XAxis
              dataKey="month"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fill: "#7e9094" }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 10, fill: "#b9c2c0" }}
            />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Bar
              dataKey="subscriptionRevenue"
              stackId="rev"
              fill="var(--color-subscriptionRevenue)"
            />
            <Bar
              dataKey="placementFeeRevenue"
              stackId="rev"
              fill="var(--color-placementFeeRevenue)"
              radius={[3, 3, 0, 0]}
            />
          </BarChart>
        </ChartContainer>
      )}
    </Card>
  );
}
