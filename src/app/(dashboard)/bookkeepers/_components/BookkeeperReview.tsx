"use client";

import { useState, type ReactNode } from "react";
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

type FileItem = { title?: string; fileUrl?: string };

type Bookkeeper = {
  _id: string;
  status: ReviewStatus;
  applicationStatus?: "draft" | "submitted";
  rejectionReason?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phoneNumber?: string;
  city?: string;
  state?: string;
  linkedInProfile?: string;
  professionalTitle?: string;
  professionalBio?: string;
  languages?: string[];
  skills?: string[];
  yearsOfExperience?: number | string;
  hourlyRate?: number;
  experience?: string;
  highestBookkeeperCredential?: string;
  industryExperience?: string | string[];
  quiceBooksOnline?: string;
  quickBooksDesktop?: string;
  xero?: string;
  freshBooks?: string;
  waveAccounting?: string;
  excelSheets?: string;
  workArrangement?: string | string[];
  engagmentType?: string | string[];
  availabilityDays?: string | string[];
  hourRateRange?: string;
  uploadResume?: string;
  uploadAssessment?: string;
  certifications?: FileItem[];
  portfolio?: FileItem[];
  additionalNote?: string;
  createdAt?: string;
};

function fullName(row: Bookkeeper) {
  return (
    [row.firstName, row.lastName].filter(Boolean).join(" ").trim() ||
    row.email ||
    "Unnamed applicant"
  );
}

function fileLink(url?: string, label = "Open file"): ReactNode {
  if (!url) return undefined;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="text-[#00504D] underline underline-offset-2"
    >
      {label}
    </a>
  );
}

function fileList(items?: FileItem[]): ReactNode {
  if (!items?.length) return undefined;
  return (
    <ul className="space-y-1">
      {items.map((item, index) => (
        <li key={`${item.title}-${index}`}>
          {item.fileUrl
            ? fileLink(item.fileUrl, item.title || "File")
            : item.title}
        </li>
      ))}
    </ul>
  );
}

export default function BookkeeperReview() {
  const queryClient = useQueryClient();
  const list = useReviewList<Bookkeeper>(
    "/bookkeeper/admin/all",
    "bookkeepers",
  );
  const [selected, setSelected] = useState<Bookkeeper | null>(null);

  async function review(
    bookkeeper: Bookkeeper,
    status: "approved" | "rejected",
    rejectionReason?: string,
  ) {
    try {
      await apiRequest(`/bookkeeper/${bookkeeper._id}/review`, {
        method: "PATCH",
        body: { status, rejectionReason },
      });
    } catch (error) {
      throw new Error(errorMessage(error));
    }
    toast.success(`${fullName(bookkeeper)} has been ${status}.`);
    await queryClient.invalidateQueries({ queryKey: ["bookkeepers"] });
  }

  return (
    <>
      <ReviewTable
        label="Bookkeepers"
        rows={list.rows}
        rowKey={(row) => row._id}
        rowName={fullName}
        columns={[
          {
            heading: "Name",
            cell: (row) => (
              <span className="font-medium text-[#153237]">
                {fullName(row)}
              </span>
            ),
          },
          { heading: "Email", cell: (row) => row.email ?? "—" },
          { heading: "Title", cell: (row) => row.professionalTitle ?? "—" },
          {
            heading: "Application",
            cell: (row) =>
              row.applicationStatus === "submitted" ? "Submitted" : "Draft",
          },
          { heading: "Joined", cell: (row) => formatDate(row.createdAt) },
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
            ? errorMessage(list.query.error, "Bookkeepers could not be loaded.")
            : undefined
        }
        onView={setSelected}
      />
      {selected && (
        <ReviewDialog
          open
          onOpenChange={(open) => !open && setSelected(null)}
          title={fullName(selected)}
          subtitle={`${selected.professionalTitle ?? "Bookkeeper"} · ${
            selected.applicationStatus === "submitted"
              ? "application submitted"
              : "application in draft"
          }`}
          status={selected.status}
          requireRejectionReason
          note={
            selected.status === "rejected" && selected.rejectionReason
              ? `Previously rejected: ${selected.rejectionReason}`
              : undefined
          }
          sections={[
            {
              title: "Contact",
              items: [
                { label: "Email", value: selected.email },
                { label: "Phone", value: selected.phoneNumber },
                {
                  label: "Location",
                  value: [selected.city, selected.state]
                    .filter(Boolean)
                    .join(", "),
                },
                {
                  label: "LinkedIn",
                  value: fileLink(selected.linkedInProfile, "Profile"),
                },
              ],
            },
            {
              title: "Professional",
              items: [
                { label: "Bio", value: selected.professionalBio },
                {
                  label: "Years of experience",
                  value: selected.yearsOfExperience,
                },
                { label: "Experience", value: selected.experience },
                {
                  label: "Highest credential",
                  value: selected.highestBookkeeperCredential,
                },
                {
                  label: "Industry experience",
                  value: selected.industryExperience,
                },
                { label: "Skills", value: selected.skills },
                { label: "Languages", value: selected.languages },
                {
                  label: "Hourly rate",
                  value: selected.hourlyRate ?? selected.hourRateRange,
                },
              ],
            },
            {
              title: "Software",
              items: [
                {
                  label: "QuickBooks Online",
                  value: selected.quiceBooksOnline,
                },
                {
                  label: "QuickBooks Desktop",
                  value: selected.quickBooksDesktop,
                },
                { label: "Xero", value: selected.xero },
                { label: "FreshBooks", value: selected.freshBooks },
                { label: "Wave", value: selected.waveAccounting },
                { label: "Excel / Sheets", value: selected.excelSheets },
              ],
            },
            {
              title: "Availability",
              items: [
                { label: "Work arrangement", value: selected.workArrangement },
                { label: "Engagement type", value: selected.engagmentType },
                { label: "Available days", value: selected.availabilityDays },
              ],
            },
            {
              title: "Documents",
              items: [
                { label: "Resume", value: fileLink(selected.uploadResume) },
                {
                  label: "Assessment",
                  value: fileLink(selected.uploadAssessment),
                },
                {
                  label: "Certifications",
                  value: fileList(selected.certifications),
                },
                { label: "Portfolio", value: fileList(selected.portfolio) },
                { label: "Notes", value: selected.additionalNote },
              ],
            },
          ]}
          onApprove={() => review(selected, "approved")}
          onReject={(reason) => review(selected, "rejected", reason)}
        />
      )}
    </>
  );
}
