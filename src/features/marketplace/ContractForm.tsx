"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessage } from "@/lib/api";
import { personName, useAdminMeeting, useCreateContract } from "./api";

const TEMPLATE = (client: string, bookkeeper: string, title: string) =>
  `SERVICE AGREEMENT\n\nThis agreement is between ${client} (the “Client”) and ${bookkeeper} (the “Bookkeeper”) for the project “${title}”.\n\n1. Scope. The Bookkeeper will perform the services described in the project details and scope summary.\n2. Fees. The Client agrees to pay the project value shown above. The Bookkeepers Marketplace platform fee is paid by the Client before work begins.\n3. Confidentiality. Both parties will keep the other’s financial information confidential.\n4. Independent contractor. The Bookkeeper is an independent contractor, not an employee of the Client.\n5. Termination. Either party may end the engagement with written notice; fees for completed work remain payable.`;

const input = "mt-1 h-10 border-[#CDDCDA]";

function Form({ meetingId }: { meetingId: string }) {
  const router = useRouter();
  const meeting = useAdminMeeting(meetingId);
  const create = useCreateContract();
  const m = meeting.data;
  const request = typeof m?.requestId === "object" ? m.requestId : undefined;
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [terms, setTerms] = useState("");
  const [value, setValue] = useState("");
  const [deadline, setDeadline] = useState("");
  const [scope, setScope] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  if (meeting.isLoading)
    return <p className="text-sm text-[#718589]">Loading interview…</p>;
  if (meeting.error || !m)
    return (
      <p role="alert" className="text-sm text-red-600">
        {errorMessage(meeting.error, "We couldn't find that interview.")}
      </p>
    );
  if (m.status !== "completed")
    return (
      <p role="alert" className="text-sm text-red-600">
        The interview must be marked completed before a contract can be created.
      </p>
    );

  const projectTitle = touched ? title : title || request?.projectTitle || "";
  const projectValue = touched
    ? value
    : value || (request?.projectValue ? String(request.projectValue) : "");
  const client = personName(m.businessId);
  const bookkeeper = personName(m.bookkeeperId);
  const contractText =
    terms || TEMPLATE(client, bookkeeper, projectTitle || "the project");
  const num = Number(projectValue);
  const valid =
    projectTitle.trim() &&
    details.trim() &&
    contractText.trim() &&
    Number.isFinite(num) &&
    num >= 5 &&
    num <= 9999999 &&
    agreed;

  const submit = async () => {
    setError(null);
    try {
      const res = await create.mutateAsync({
        meetingId,
        projectTitle: projectTitle.trim(),
        projectDetails: details.trim(),
        contractText,
        projectValue: Math.round(num * 100) / 100,
        deadline: deadline || undefined,
        scopeSummary: scope
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean)
          .map((title) => ({ title })),
        businessAgreed: true,
        bookkeeperAgreed: true,
      });
      toast.success("Contract sent to the bookkeeper for signature");
      router.push(`/engagements/${res.data._id}`);
    } catch (e) {
      setError(errorMessage(e, "Could not create the contract."));
    }
  };

  return (
    <div className="space-y-5">
      <Link href="/meetings" className="text-sm text-[#245858] underline">
        ← Back to interviews
      </Link>
      <p className="text-sm text-[#718589]">
        {client} · {bookkeeper}. The bookkeeper signs first, then the business,
        then the business pays the 10% platform fee.
      </p>
      <div className="space-y-4 rounded-lg border border-[#E3EAE7] bg-white p-4">
        <label className="block text-xs">
          Project title
          <Input
            value={projectTitle}
            onChange={(e) => {
              setTouched(true);
              setTitle(e.target.value);
            }}
            className={input}
          />
        </label>
        <label className="block text-xs">
          Project details
          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            rows={4}
            className="mt-1 w-full rounded-md border border-[#CDDCDA] p-2 text-sm"
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs">
            Project value (USD, 5–9,999,999)
            <Input
              type="number"
              min={5}
              step="0.01"
              value={projectValue}
              onChange={(e) => {
                setTouched(true);
                setValue(e.target.value);
              }}
              className={input}
            />
          </label>
          <label className="block text-xs">
            Deadline (optional)
            <Input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className={input}
            />
          </label>
        </div>
        {num >= 5 && (
          <p className="text-xs text-[#718589]">
            Platform fee (10%): ${(num / 10).toFixed(2)}, paid by the business.
          </p>
        )}
        <label className="block text-xs">
          Scope items (one per line)
          <textarea
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            rows={3}
            className="mt-1 w-full rounded-md border border-[#CDDCDA] p-2 text-sm"
          />
        </label>
        <label className="block text-xs">
          Contract text
          <textarea
            aria-label="Contract text"
            value={contractText}
            onChange={(e) => setTerms(e.target.value)}
            rows={10}
            className="mt-1 w-full rounded-md border border-[#CDDCDA] p-2 font-mono text-xs"
          />
        </label>
        <label className="flex items-start gap-2 text-xs">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-0.5"
          />
          Both the business and the bookkeeper have agreed to these terms in the
          interview.
        </label>
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        <div className="flex gap-3">
          <Button
            disabled={!valid || create.isPending}
            onClick={() => void submit()}
            className="cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D]"
          >
            {create.isPending ? "Sending…" : "Send contract"}
          </Button>
          <Button asChild variant="outline">
            <Link href="/meetings">Cancel</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function ContractForm({ meetingId }: { meetingId?: string }) {
  if (!meetingId)
    return (
      <p role="alert" className="text-sm text-red-600">
        Pick a completed interview first, then choose “Create contract”.
      </p>
    );
  return <Form meetingId={meetingId} />;
}
