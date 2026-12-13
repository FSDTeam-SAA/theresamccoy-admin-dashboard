"use client";

import { useState } from "react";
import Link from "next/link";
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
import { Pill } from "@/features/marketplace/ui";
import { errorMessage } from "@/lib/api";
import { useCourses, useDeleteCourse, useSaveCourse, type Course } from "./api";

const sel =
  "mt-1 h-10 w-full rounded-md border border-[#CDDCDA] bg-white px-2 text-sm";

function CourseDialog({
  course,
  onClose,
}: {
  course: Course | "new";
  onClose: () => void;
}) {
  const editing = course === "new" ? undefined : course;
  const save = useSaveCourse(editing?._id);
  const [name, setName] = useState(editing?.name ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [price, setPrice] = useState(String(editing?.price ?? 0));
  const [level, setLevel] = useState(editing?.level ?? "beginner");
  const [status, setStatus] = useState(editing?.status ?? "draft");
  const [instructor, setInstructor] = useState(editing?.instructor ?? "");
  const [validity, setValidity] = useState(
    String(editing?.validityMonths ?? 0),
  );
  const [photo, setPhoto] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    try {
      await save.mutateAsync({
        fields: {
          name: name.trim(),
          description: description.trim() || undefined,
          price: Number(price) || 0,
          level,
          status,
          instructor: instructor.trim() || undefined,
          validityMonths: Math.min(
            120,
            Math.max(0, Math.trunc(Number(validity)) || 0),
          ),
        },
        photo,
      });
      toast.success(editing ? "Course updated" : "Course created");
      onClose();
    } catch (e) {
      setError(errorMessage(e, "Could not save the course."));
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto bg-white sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit course" : "New course"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <label className="block text-xs">
            Course name
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 h-10"
            />
          </label>
          <label className="block text-xs">
            Description
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="mt-1 w-full rounded-md border border-[#CDDCDA] p-2 text-sm"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs">
              Price (USD, 0 = free)
              <Input
                type="number"
                min={0}
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="mt-1 h-10"
              />
            </label>
            <label className="block text-xs">
              Instructor
              <Input
                value={instructor}
                onChange={(e) => setInstructor(e.target.value)}
                className="mt-1 h-10"
              />
            </label>
            <label className="block text-xs">
              Level
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className={sel}
              >
                <option>beginner</option>
                <option>intermediate</option>
                <option>advanced</option>
              </select>
            </label>
            <label className="block text-xs">
              Status
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as Course["status"])}
                className={sel}
              >
                <option value="draft">draft</option>
                <option value="published">published</option>
              </select>
            </label>
          </div>
          <label className="block text-xs">
            Certificate valid for (months)
            <Input
              type="number"
              min={0}
              max={120}
              step={1}
              value={validity}
              onChange={(e) => setValidity(e.target.value)}
              aria-describedby="validity-help"
              className="mt-1 h-10 w-32"
            />
            <span id="validity-help" className="mt-1 block text-[#718589]">
              0 = never expires (maximum 120). Learners can renew from 60 days
              before expiry.
            </span>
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
            {save.isPending ? "Saving…" : "Save course"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function CourseList() {
  const { data, isLoading, error } = useCourses();
  const remove = useDeleteCourse();
  const [editing, setEditing] = useState<Course | "new" | null>(null);
  const [deleting, setDeleting] = useState<Course | null>(null);

  return (
    <section className="space-y-5">
      <div className="flex justify-end">
        <Button
          onClick={() => setEditing("new")}
          className="cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D]"
        >
          <Plus className="size-4" aria-hidden="true" />
          New course
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage(error, "We couldn't load courses.")}
        </p>
      ) : isLoading ? (
        <p className="text-sm text-[#718589]">Loading…</p>
      ) : !data?.length ? (
        <p className="rounded-lg bg-white p-8 text-center text-sm text-[#718589]">
          No courses yet.
        </p>
      ) : (
        <ul className="space-y-3">
          {data.map((c) => {
            const lessons = (c.modules ?? []).reduce(
              (n, m) => n + m.lessons.length,
              0,
            );
            return (
              <li
                key={c._id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E3EAE7] bg-white p-4"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-[15px] font-medium text-[#153237]">
                    <Link href={`/courses/${c._id}`} className="underline">
                      {c.name}
                    </Link>
                    <Pill
                      value={c.status === "published" ? "active" : "pending"}
                    />
                    <span className="sr-only">{c.status}</span>
                  </p>
                  <p className="text-xs text-[#718589]">
                    {c.level} · {(c.modules ?? []).length} modules · {lessons}{" "}
                    lessons · {c.price > 0 ? `$${c.price}` : "Free"}
                    {c.instructor ? ` · ${c.instructor}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/courses/${c._id}`}>Edit content</Link>
                  </Button>
                  <button
                    type="button"
                    aria-label={`Edit details of ${c.name}`}
                    onClick={() => setEditing(c)}
                    className="flex size-9 cursor-pointer items-center justify-center rounded-md border border-[#C8DCD6] bg-[#EDF5F2] text-[#00504D]"
                  >
                    <Pencil className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${c.name}`}
                    onClick={() => setDeleting(c)}
                    className="flex size-9 cursor-pointer items-center justify-center rounded-md border border-red-200 bg-red-50 text-red-600"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {editing && (
        <CourseDialog
          key={editing === "new" ? "new" : editing._id}
          course={editing}
          onClose={() => setEditing(null)}
        />
      )}
      <DeleteModal
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this course?"
        description={`“${deleting?.name ?? ""}” and all its lessons will be removed. Enrollments and certificates already issued are kept.`}
        onConfirm={async () => {
          if (deleting) {
            await remove.mutateAsync(deleting._id);
            toast.success("Course deleted");
          }
        }}
      />
    </section>
  );
}
