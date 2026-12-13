"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2, X } from "lucide-react";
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
import { useForms } from "@/features/assessments/api";
import { useCourses } from "@/features/courses/api";
import { Pill } from "@/features/marketplace/ui";
import { errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import {
  MAX_TRACK_COURSES,
  courseIdOf,
  useDeleteTrack,
  useSaveTrack,
  useTrackCompletions,
  useTracks,
  type Track,
} from "./api";

const sel =
  "mt-1 h-10 w-full rounded-md border border-[#CDDCDA] bg-white px-2 text-sm";
const iconBtn =
  "flex size-7 cursor-pointer items-center justify-center rounded-md border border-[#C8DCD6] text-[#00504D] disabled:cursor-not-allowed disabled:opacity-40";

export function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

function TrackDialog({
  track,
  onClose,
}: {
  track: Track | "new";
  onClose: () => void;
}) {
  const editing = track === "new" ? undefined : track;
  const save = useSaveTrack(editing?._id);
  const { data: courses = [] } = useCourses();
  const { data: forms = [] } = useForms();
  const [name, setName] = useState(editing?.name ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [status, setStatus] = useState<Track["status"]>(
    editing?.status ?? "draft",
  );
  const [capstone, setCapstone] = useState(editing?.capstoneFormId ?? "");
  const [courseIds, setCourseIds] = useState<string[]>(
    (editing?.courseIds ?? []).map(courseIdOf),
  );
  const [photo, setPhoto] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const byId = new Map(courses.map((c) => [c._id, c]));
  const available = courses.filter(
    (c) => c.status === "published" && !courseIds.includes(c._id),
  );
  const full = courseIds.length >= MAX_TRACK_COURSES;

  const submit = async () => {
    setError(null);
    try {
      await save.mutateAsync({
        fields: {
          name: name.trim(),
          description: description.trim(),
          courseIds,
          capstoneFormId: capstone || null,
          status,
        },
        photo,
      });
      toast.success(editing ? "Track updated" : "Track created");
      onClose();
    } catch (e) {
      setError(errorMessage(e, "Could not save the track."));
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto bg-white sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit track" : "New track"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <label className="block text-xs">
            Track name
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={160}
              className="mt-1 h-10"
            />
          </label>
          <label className="block text-xs">
            Description
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={2000}
              rows={3}
              className="mt-1 w-full rounded-md border border-[#CDDCDA] p-2 text-sm"
            />
          </label>
          <label className="block text-xs">
            Cover photo (PNG, JPG)
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
              className="mt-1 block text-xs"
            />
          </label>
          <fieldset className="space-y-2 rounded-md bg-[#F4F8F7] p-3">
            <legend className="px-1 text-xs text-[#718589]">
              Courses in learning order ({courseIds.length}/{MAX_TRACK_COURSES})
            </legend>
            {courseIds.length === 0 && (
              <p className="text-xs text-[#718589]">No courses added yet.</p>
            )}
            <ol className="space-y-1">
              {courseIds.map((id, i) => {
                const c = byId.get(id);
                const label = c?.name ?? "Unknown course";
                return (
                  <li
                    key={id}
                    className="flex items-center justify-between gap-2 rounded-md bg-white px-2 py-1 text-sm"
                  >
                    <span>
                      {i + 1}. {label}
                      {c && c.status !== "published" && (
                        <span className="text-xs text-amber-700"> (draft)</span>
                      )}
                    </span>
                    <span className="flex gap-1">
                      <button
                        type="button"
                        aria-label={`Move ${label} up`}
                        disabled={i === 0}
                        onClick={() => setCourseIds(move(courseIds, i, i - 1))}
                        className={iconBtn}
                      >
                        <ArrowUp className="size-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${label} down`}
                        disabled={i === courseIds.length - 1}
                        onClick={() => setCourseIds(move(courseIds, i, i + 1))}
                        className={iconBtn}
                      >
                        <ArrowDown className="size-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${label}`}
                        onClick={() =>
                          setCourseIds(courseIds.filter((x) => x !== id))
                        }
                        className={`${iconBtn} border-red-200 text-red-600`}
                      >
                        <X className="size-4" />
                      </button>
                    </span>
                  </li>
                );
              })}
            </ol>
            <label className="block text-xs">
              Add a published course
              <select
                value=""
                disabled={full || !available.length}
                onChange={(e) =>
                  e.target.value && setCourseIds([...courseIds, e.target.value])
                }
                className={sel}
              >
                <option value="">
                  {available.length
                    ? "Select a course…"
                    : "No more published courses"}
                </option>
                {available.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          </fieldset>
          <label className="block text-xs">
            Capstone assessment (optional)
            <select
              value={capstone}
              onChange={(e) => setCapstone(e.target.value)}
              className={sel}
            >
              <option value="">None</option>
              {forms.map((f) => (
                <option key={f._id} value={f._id}>
                  {f.title}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs">
            Status
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as Track["status"])}
              className={sel}
            >
              <option value="draft">draft</option>
              <option value="published">published</option>
            </select>
          </label>
          <p className="text-xs text-[#718589]">
            A published track can only contain published courses. The credential
            is issued automatically when a learner finishes every course (and
            the capstone, if set).
          </p>
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          <Button
            disabled={!name.trim() || save.isPending}
            onClick={() => void submit()}
            className="w-full cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D]"
          >
            {save.isPending ? "Saving…" : "Save track"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CompletionsDialog({
  track,
  onClose,
}: {
  track: Track;
  onClose: () => void;
}) {
  const { data, isLoading, error } = useTrackCompletions(track._id);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto bg-white sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>Completions: {track.name}</DialogTitle>
        </DialogHeader>
        {error ? (
          <p role="alert" className="text-sm text-red-600">
            {errorMessage(error, "We couldn't load completions.")}
          </p>
        ) : isLoading ? (
          <p className="text-sm text-[#718589]">Loading…</p>
        ) : !data?.length ? (
          <p className="text-sm text-[#718589]">
            Nobody has completed this track yet.
          </p>
        ) : (
          <table className="w-full text-left text-[13px]">
            <thead className="text-xs text-[#354440]">
              <tr>
                <th className="py-2 font-medium">Learner</th>
                <th className="py-2 font-medium">Email</th>
                <th className="py-2 font-medium">Completed</th>
              </tr>
            </thead>
            <tbody>
              {data.map((c) => (
                <tr key={c._id} className="border-t border-[#EDF0EF]">
                  <td className="py-2">
                    {[c.userId?.firstName, c.userId?.lastName]
                      .filter(Boolean)
                      .join(" ") || "—"}
                  </td>
                  <td className="py-2 text-[#718589]">
                    {c.userId?.email ?? "—"}
                  </td>
                  <td className="py-2 text-[#718589]">
                    {formatDate(c.completedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Specialization tracks: ordered courses plus an optional capstone assessment. */
export default function TrackList() {
  const { data, isLoading, error } = useTracks();
  const remove = useDeleteTrack();
  const [editing, setEditing] = useState<Track | "new" | null>(null);
  const [deleting, setDeleting] = useState<Track | null>(null);
  const [viewing, setViewing] = useState<Track | null>(null);

  return (
    <section className="space-y-5">
      <div className="flex justify-end">
        <Button
          onClick={() => setEditing("new")}
          className="cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D]"
        >
          <Plus className="size-4" aria-hidden="true" />
          New track
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage(error, "We couldn't load tracks.")}
        </p>
      ) : isLoading ? (
        <p className="text-sm text-[#718589]">Loading…</p>
      ) : !data?.length ? (
        <p className="rounded-lg bg-white p-8 text-center text-sm text-[#718589]">
          No tracks yet.
        </p>
      ) : (
        <ul className="space-y-3">
          {data.map((t) => (
            <li
              key={t._id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E3EAE7] bg-white p-4"
            >
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-[15px] font-medium text-[#153237]">
                  {t.name}
                  <Pill
                    value={t.status === "published" ? "active" : "pending"}
                  />
                  <span className="sr-only">{t.status}</span>
                </p>
                <p className="text-xs text-[#718589]">
                  {t.courseIds.length}{" "}
                  {t.courseIds.length === 1 ? "course" : "courses"}
                  {t.capstoneFormId ? " · capstone assessment" : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="cursor-pointer"
                  aria-label={`Completions of ${t.name}`}
                  onClick={() => setViewing(t)}
                >
                  Completions
                </Button>
                <button
                  type="button"
                  aria-label={`Edit ${t.name}`}
                  onClick={() => setEditing(t)}
                  className="flex size-9 cursor-pointer items-center justify-center rounded-md border border-[#C8DCD6] bg-[#EDF5F2] text-[#00504D]"
                >
                  <Pencil className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${t.name}`}
                  onClick={() => setDeleting(t)}
                  className="flex size-9 cursor-pointer items-center justify-center rounded-md border border-red-200 bg-red-50 text-red-600"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <TrackDialog
          key={editing === "new" ? "new" : editing._id}
          track={editing}
          onClose={() => setEditing(null)}
        />
      )}
      {viewing && (
        <CompletionsDialog track={viewing} onClose={() => setViewing(null)} />
      )}
      <DeleteModal
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this track?"
        description={`“${deleting?.name ?? ""}” will be removed. Credentials already earned stay verifiable.`}
        onConfirm={async () => {
          if (deleting) {
            await remove.mutateAsync(deleting._id);
            toast.success("Track deleted");
          }
        }}
      />
    </section>
  );
}
