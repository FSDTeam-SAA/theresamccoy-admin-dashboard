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
  /** Approved, but the owner changed answers the matcher uses since. */
  needsReview?: boolean;
  changedFields?: string[];
  createdAt?: string;
};

const FIELD_LABELS: Record<string, string> = {
  industry: "Industry",
  supportType: "Support type",
  engagementTypes: "Engagement types",
  onsiteOrVirtual: "Onsite or virtual",
  currentSystem: "Current system",
  servicesYouAreLookingFor: "Services",
};

export default function BusinessOwnerReview() {
  const queryClient = useQueryClient();
  const [changedOnly, setChangedOnly] = useState(false);
  const list = useReviewList<BusinessOwner>(
    "/businesswoner",
    "business-owners",
    changedOnly ? { needsReview: "true" } : {},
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
      action === "approve" && owner.status === "approved"
        ? `${owner.businessName}'s changes are confirmed.`
        : `${owner.businessName} has been ${action === "approve" ? "approved" : "rejected"}.`,
    );
    await queryClient.invalidateQueries({ queryKey: ["business-owners"] });
  }

  return (
    <>
      <label className="mb-3 flex items-center gap-2 text-sm text-[#153237]">
        <input
          type="checkbox"
          checked={changedOnly}
          onChange={(e) => {
            setChangedOnly(e.target.checked);
            list.setStatus(e.target.checked ? undefined : "pending");
          }}
        />
        Only approved businesses that changed their requirements
      </label>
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
            cell: (row) => (
              <span className="inline-flex flex-wrap items-center justify-center gap-1">
                <ReviewStatusBadge status={row.status} />
                {row.needsReview && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">
                    Changed
                  </span>
                )}
              </span>
            ),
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
          approveLabel={
            selected.status === "approved" && selected.needsReview
              ? "Confirm changes"
              : undefined
          }
          note={
            selected.needsReview && selected.changedFields?.length ? (
              <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">
                Changed since approval:{" "}
                {selected.changedFields
                  .map((f) => FIELD_LABELS[f] ?? f)
                  .join(", ")}
                . The owner still sees matches; confirm or reject the changes.
              </p>
            ) : undefined
          }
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
