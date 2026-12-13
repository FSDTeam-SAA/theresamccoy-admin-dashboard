"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import DeleteModal from "@/components/deleteModal/DeleteModal";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Pill, StatusTabs, Table, muted, td } from "@/features/marketplace/ui";
import { errorMessage } from "@/lib/api";
import {
  SESSION_STATUSES,
  useSessionActions,
  useSessions,
  type MentoringSession,
} from "./api";

const TABS = ["all", ...SESSION_STATUSES] as const;
const pad = (n: number) => String(n).padStart(2, "0");

/** ISO instant -> value for <input type="datetime-local"> in the admin's local time. */
export function toLocalInput(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
/** datetime-local value (admin's local time) -> ISO instant. */
export const localToIso = (value: string) => new Date(value).toISOString();

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
const person = (u?: MentoringSession["bookedBy"]) =>
  u
    ? [u.firstName, u.lastName].filter(Boolean).join(" ") || u.email || "—"
    : "";

function SessionDialog({
  session,
  onClose,
}: {
  session?: MentoringSession;
  onClose: () => void;
}) {
  const actions = useSessionActions();
  const timeLocked = !!session && session.status !== "open";
  const [mentor, setMentor] = useState(session?.mentorName ?? "");
  const [startsAt, setStartsAt] = useState(toLocalInput(session?.startsAt));
  const [minutes, setMinutes] = useState(
    String(session?.durationMinutes ?? 45),
  );
  const [topic, setTopic] = useState(session?.topic ?? "");
  const [link, setLink] = useState(session?.meetingLink ?? "");
  const [error, setError] = useState<string | null>(null);
  const pending = actions.create.isPending || actions.update.isPending;
  const mins = Number(minutes);
  const linkOk = !link.trim() || /^https:\/\/\S+$/i.test(link.trim());
  const valid =
    mentor.trim() &&
    (timeLocked || startsAt) &&
    Number.isInteger(mins) &&
    mins >= 15 &&
    mins <= 240 &&
    linkOk;

  const submit = async () => {
    setError(null);
    try {
      if (session) {
        await actions.update.mutateAsync({
          id: session._id,
          body: {
            mentorName: mentor.trim(),
            topic: topic.trim(),
            meetingLink: link.trim(),
            ...(timeLocked
              ? {}
              : { startsAt: localToIso(startsAt), durationMinutes: mins }),
          },
        });
      } else {
        await actions.create.mutateAsync({
          mentorName: mentor.trim(),
          startsAt: localToIso(startsAt),
          durationMinutes: mins,
          topic: topic.trim() || undefined,
          meetingLink: link.trim() || undefined,
        });
      }
      toast.success(session ? "Session updated" : "Session created");
      onClose();
    } catch (e) {
      setError(errorMessage(e, "Could not save the session."));
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto bg-white sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>
            {session ? "Edit session" : "New mentoring session"}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <label className="block text-xs">
            Mentor name
            <Input
              value={mentor}
              onChange={(e) => setMentor(e.target.value)}
              maxLength={120}
              className="mt-1 h-10"
            />
          </label>
          <label className="block text-xs">
            Starts at (your local time)
            <Input
              type="datetime-local"
              value={startsAt}
              disabled={timeLocked}
              onChange={(e) => setStartsAt(e.target.value)}
              className="mt-1 h-10"
            />
          </label>
          <label className="block text-xs">
            Duration (minutes, 15–240)
            <Input
              type="number"
              min={15}
              max={240}
              value={minutes}
              disabled={timeLocked}
              onChange={(e) => setMinutes(e.target.value)}
              className="mt-1 h-10 w-32"
            />
          </label>
          {timeLocked && (
            <p className="text-xs text-[#718589]">
              The time of a booked session cannot be changed. Cancel it and
              publish a new slot instead.
            </p>
          )}
          <label className="block text-xs">
            Topic
            <Input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              maxLength={300}
              className="mt-1 h-10"
            />
          </label>
          <label className="block text-xs">
            Meeting link (https)
            <Input
              type="url"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://meet.example.com/…"
              aria-invalid={!linkOk}
              className="mt-1 h-10"
            />
            <span className="mt-1 block text-[#718589]">
              Only shown to the learner who books the slot.
            </span>
          </label>
          {!linkOk && (
            <p role="alert" className="text-xs text-red-600">
              The meeting link must start with https://
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          <Button
            disabled={!valid || pending}
            onClick={() => void submit()}
            className="w-full cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D]"
          >
            {pending ? "Saving…" : "Save session"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function NotesDialog({
  session,
  mode,
  onClose,
}: {
  session: MentoringSession;
  mode: "cancel" | "complete";
  onClose: () => void;
}) {
  const actions = useSessionActions();
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const op = mode === "cancel" ? actions.cancel : actions.complete;

  const submit = async () => {
    setError(null);
    try {
      await op.mutateAsync({
        id: session._id,
        notes: notes.trim() || undefined,
      });
      toast.success(
        mode === "cancel" ? "Session cancelled" : "Session completed",
      );
      onClose();
    } catch (e) {
      setError(errorMessage(e, "Could not update the session."));
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-white sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>
            {mode === "cancel" ? "Cancel this session?" : "Complete session"}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-sm text-[#354440]">
            {mode === "cancel"
              ? session.status === "booked"
                ? `This session is booked by ${person(session.bookedBy) || "a learner"}. They will be notified that it was cancelled.`
                : "This open slot will be cancelled and no longer offered."
              : "Mark this booked session as held."}
          </p>
          <label className="block text-xs">
            {mode === "cancel"
              ? "Reason (shown in the notes)"
              : "Notes (optional)"}
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={2000}
              rows={3}
              className="mt-1 w-full rounded-md border border-[#CDDCDA] p-2 text-sm"
            />
          </label>
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Keep session
            </Button>
            <Button
              disabled={op.isPending}
              onClick={() => void submit()}
              variant={mode === "cancel" ? "destructive" : "default"}
              className="cursor-pointer"
            >
              {mode === "cancel" ? "Cancel session" : "Mark completed"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Mentoring slots the admin publishes, and the sessions learners book. */
export default function MentoringAdmin() {
  const [tab, setTab] = useState<string>("all");
  const { data, isLoading, error } = useSessions(
    tab === "all" ? undefined : tab,
  );
  const actions = useSessionActions();
  const [editing, setEditing] = useState<MentoringSession | "new" | null>(null);
  const [deleting, setDeleting] = useState<MentoringSession | null>(null);
  const [notes, setNotes] = useState<{
    session: MentoringSession;
    mode: "cancel" | "complete";
  } | null>(null);
  const rows = data ?? [];

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StatusTabs tabs={TABS} value={tab} onChange={setTab} />
        <Button
          onClick={() => setEditing("new")}
          className="cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D]"
        >
          <Plus className="size-4" aria-hidden="true" />
          New session
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage(error, "We couldn't load mentoring sessions.")}
        </p>
      ) : (
        <Table
          heads={[
            "When",
            "Mentor",
            "Topic",
            "Duration",
            "Booked by",
            "Status",
            "Actions",
          ]}
          colSpan={7}
          loading={isLoading}
          empty={!isLoading && rows.length === 0}
        >
          {rows.map((s) => (
            <tr
              key={s._id}
              className="border-t border-[#EDF0EF] hover:bg-[#FAFCFB]"
            >
              <td className={td}>{when(s.startsAt)}</td>
              <td className={td}>{s.mentorName}</td>
              <td className={muted}>{s.topic || "—"}</td>
              <td className={muted}>{s.durationMinutes} min</td>
              <td className={muted}>
                {s.bookedBy ? (
                  <>
                    {person(s.bookedBy)}
                    {s.bookedBy.email && (
                      <p className="text-[11px]">{s.bookedBy.email}</p>
                    )}
                  </>
                ) : (
                  "—"
                )}
              </td>
              <td className="px-4 py-3.5">
                <Pill value={s.status} />
              </td>
              <td className="px-4 py-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  {(s.status === "open" || s.status === "booked") && (
                    <button
                      type="button"
                      aria-label={`Edit session with ${s.mentorName}`}
                      onClick={() => setEditing(s)}
                      className="flex size-8 cursor-pointer items-center justify-center rounded-md border border-[#C8DCD6] bg-[#EDF5F2] text-[#00504D]"
                    >
                      <Pencil className="size-4" />
                    </button>
                  )}
                  {s.status === "booked" && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="cursor-pointer"
                      onClick={() => setNotes({ session: s, mode: "complete" })}
                    >
                      Complete
                    </Button>
                  )}
                  {(s.status === "open" || s.status === "booked") && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="cursor-pointer"
                      onClick={() => setNotes({ session: s, mode: "cancel" })}
                    >
                      Cancel
                    </Button>
                  )}
                  {s.status === "open" && (
                    <button
                      type="button"
                      aria-label={`Delete slot with ${s.mentorName}`}
                      onClick={() => setDeleting(s)}
                      className="flex size-8 cursor-pointer items-center justify-center rounded-md border border-red-200 bg-red-50 text-red-600"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </Table>
      )}
      {editing && (
        <SessionDialog
          key={editing === "new" ? "new" : editing._id}
          session={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {notes && (
        <NotesDialog
          key={`${notes.mode}-${notes.session._id}`}
          session={notes.session}
          mode={notes.mode}
          onClose={() => setNotes(null)}
        />
      )}
      <DeleteModal
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this open slot?"
        description="Only open slots can be deleted. To stop a booked session, cancel it instead."
        onConfirm={async () => {
          if (deleting) {
            await actions.remove.mutateAsync(deleting._id);
            toast.success("Slot deleted");
          }
        }}
      />
    </section>
  );
}
