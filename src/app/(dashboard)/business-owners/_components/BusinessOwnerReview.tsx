"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ReviewDialog } from "@/components/review/review-dialog";
import {
  ReviewStatusBadge,
  type ReviewStatus,
} from "@/components/review/review-status";
import { ReviewTable } from "@/components/review/review-table";
import { REVIEW_PAGE_SIZE, useReviewList } from "@/hooks/use-review-list";
import { apiRequest, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";

type BusinessOwner = {
  _id: string;
  status: ReviewStatus;
  fullName: string;
  businessName: string;
  businessEmail?: string;
  businessPhoneNumber?: string;
  preferredLanguage?: string;
  industry?: string;
  entityType?: string;
  yearsInBusiness?: number;
  numberOfEmployees?: number;
  businessLocation?: string;
  website?: string;
  supportType?: string;
  engagementTypes?: string[];
  annualSales?: string;
  onsiteOrVirtual?: string;
  whereDoYouStandToday?: string[];
  currentSystem?: string;
  monthlyTransactionVolume?: string;
  servicesYouAreLookingFor?: string[];
  interestedIn?: string[];
  businessCoaching?: string;
  monthlyBudgetRange?: string;
  anythingElse?: string;
  createdAt?: string;
};

export default function BusinessOwnerReview() {
  const queryClient = useQueryClient();
  const list = useReviewList<BusinessOwner>(
    "/businesswoner",
    "business-owners",
  );
  const [selected, setSelected] = useState<BusinessOwner | null>(null);

  async function review(owner: BusinessOwner, action: "approve" | "reject") {
    try {
      await apiRequest(`/businesswoner/${owner._id}/${action}`, {
        method: "PATCH",
      });
    } catch (error) {
      throw new Error(errorMessage(error));
    }
    toast.success(
      `${owner.businessName} has been ${action === "approve" ? "approved" : "rejected"}.`,
    );
    await queryClient.invalidateQueries({ queryKey: ["business-owners"] });
  }

  return (
    <>
      <ReviewTable
        label="Business owners"
        rows={list.rows}
        rowKey={(row) => row._id}
        rowName={(row) => row.businessName}
        columns={[
          {
            heading: "Business",
            cell: (row) => (
              <span className="font-medium text-[#153237]">
                {row.businessName}
              </span>
            ),
          },
          { heading: "Owner", cell: (row) => row.fullName },
          { heading: "Industry", cell: (row) => row.industry ?? "—" },
          { heading: "Location", cell: (row) => row.businessLocation ?? "—" },
          { heading: "Applied", cell: (row) => formatDate(row.createdAt) },
          {
            heading: "Status",
            center: true,
            cell: (row) => <ReviewStatusBadge status={row.status} />,
          },
        ]}
        status={list.status}
        onStatusChange={list.setStatus}
        search={list.search}
        onSearchChange={list.setSearch}
        page={list.page}
        pageSize={REVIEW_PAGE_SIZE}
        total={list.total}
        onPageChange={list.setPage}
        loading={list.query.isLoading}
        error={
          list.query.isError
            ? errorMessage(
                list.query.error,
                "Business owners could not be loaded.",
              )
            : undefined
        }
        onView={setSelected}
      />
      {selected && (
        <ReviewDialog
          open
          onOpenChange={(open) => !open && setSelected(null)}
          title={selected.businessName}
          subtitle={`${selected.fullName} · applied ${formatDate(selected.createdAt)}`}
          status={selected.status}
          sections={[
            {
              title: "Contact",
              items: [
                { label: "Business email", value: selected.businessEmail },
                { label: "Phone", value: selected.businessPhoneNumber },
                { label: "Location", value: selected.businessLocation },
                { label: "Website", value: selected.website },
                {
                  label: "Preferred language",
                  value: selected.preferredLanguage,
                },
              ],
            },
            {
              title: "Business",
              items: [
                { label: "Industry", value: selected.industry },
                { label: "Entity type", value: selected.entityType },
                { label: "Years in business", value: selected.yearsInBusiness },
                { label: "Employees", value: selected.numberOfEmployees },
                { label: "Annual sales", value: selected.annualSales },
                { label: "Support type", value: selected.supportType },
                { label: "Engagement types", value: selected.engagementTypes },
                { label: "Onsite or virtual", value: selected.onsiteOrVirtual },
              ],
            },
            {
              title: "Needs",
              items: [
                {
                  label: "Where things stand",
                  value: selected.whereDoYouStandToday,
                },
                { label: "Current system", value: selected.currentSystem },
                {
                  label: "Monthly transactions",
                  value: selected.monthlyTransactionVolume,
                },
                { label: "Services", value: selected.servicesYouAreLookingFor },
                { label: "Also interested in", value: selected.interestedIn },
                {
                  label: "Coaching / planning",
                  value: selected.businessCoaching,
                },
                { label: "Monthly budget", value: selected.monthlyBudgetRange },
                { label: "Notes", value: selected.anythingElse },
              ],
            },
          ]}
          onApprove={() => review(selected, "approve")}
          onReject={() => review(selected, "reject")}
        />
      )}
    </>
  );
}
