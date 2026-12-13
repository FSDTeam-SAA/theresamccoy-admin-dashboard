"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { MarkdownPreview } from "@/components/markdown-preview";
import { errorMessage } from "@/lib/api";
import {
  useCourse,
  useLessonActions,
  useModuleActions,
  type Lesson,
  type LessonFiles,
} from "./api";

const box = "space-y-3 rounded-lg border border-[#E3EAE7] bg-white p-4";
const linkBtn = "cursor-pointer text-xs text-[#245858] underline";
const MAX_RESOURCES = 20;
const BODY_MAX = 50_000;
type ResourceRow = { name: string; url: string };
const rowBlank = (r: ResourceRow) => !r.name.trim() && !r.url.trim();
const rowValid = (r: ResourceRow) =>
  !!r.name.trim() && /^https:\/\/\S+$/i.test(r.url.trim());

function LessonDialog({
  courseId,
  moduleId,
  lesson,
  onClose,
}: {
  courseId: string;
  moduleId: string;
  lesson?: Lesson;
  onClose: () => void;
}) {
  const actions = useLessonActions(courseId);
  const [name, setName] = useState(lesson?.name ?? "");
  const [description, setDescription] = useState(lesson?.description ?? "");
  const [minutes, setMinutes] = useState(String(lesson?.durationMinutes ?? 10));
  const [aTitle, setATitle] = useState(lesson?.assignmentTitle ?? "");
  const [aText, setAText] = useState(lesson?.assignmentInstructions ?? "");
  const [aDue, setADue] = useState(
    lesson?.assignmentDueDate?.slice(0, 10) ?? "",
  );
  const [body, setBody] = useState(lesson?.body ?? "");
  const [videoUrl, setVideoUrl] = useState(lesson?.videoUrl ?? "");
  const [resources, setResources] = useState<ResourceRow[]>(
    (lesson?.resources ?? []).map((r) => ({ name: r.name, url: r.url })),
  );
  const [files, setFiles] = useState<LessonFiles>({});
  const [error, setError] = useState<string | null>(null);
  const pending = actions.add.isPending || actions.update.isPending;
  const filledResources = resources.filter((r) => !rowBlank(r));
  const resourcesOk =
    filledResources.every(rowValid) && filledResources.length <= MAX_RESOURCES;

  const submit = async () => {
    setError(null);
    const fields = {
      name: name.trim(),
      description: description.trim() || undefined,
      durationMinutes: Number(minutes) || 0,
      assignmentTitle: aTitle.trim() || undefined,
      assignmentInstructions: aText.trim() || undefined,
      assignmentDueDate: aDue || undefined,
      body,
      videoUrl: videoUrl.trim(),
      resources: JSON.stringify(
        filledResources.map((r) => ({
          name: r.name.trim(),
          url: r.url.trim(),
        })),
      ),
    };
    try {
      if (lesson)
        await actions.update.mutateAsync({
          lessonId: lesson._id,
          fields,
          files,
        });
      else await actions.add.mutateAsync({ moduleId, fields, files });
      toast.success(lesson ? "Lesson updated" : "Lesson added");
      onClose();
    } catch (e) {
      setError(errorMessage(e, "Could not save the lesson."));
    }
  };
  const pick = (k: keyof LessonFiles, label: string, accept: string) => (
    <label className="block text-xs">
      {label}
      <input
        type="file"
        accept={accept}
        onChange={(e) =>
          setFiles((f) => ({ ...f, [k]: e.target.files?.[0] ?? null }))
        }
        className="mt-1 block text-xs"
      />
    </label>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto bg-white sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>{lesson ? "Edit lesson" : "Add lesson"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <label className="block text-xs">
            Lesson name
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
          <label className="block text-xs">
            Duration (minutes)
            <Input
              type="number"
              min={0}
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              className="mt-1 h-10 w-32"
            />
          </label>
          <label className="block text-xs">
            Lesson text (Markdown)
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={8}
              maxLength={BODY_MAX}
              className="mt-1 w-full rounded-md border border-[#CDDCDA] p-2 font-mono text-sm"
            />
          </label>
          <MarkdownPreview source={body} />
          <label className="block text-xs">
            Video link (YouTube or Vimeo)
            <Input
              type="url"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=…"
              aria-describedby="video-url-help"
              className="mt-1 h-10"
            />
            <span id="video-url-help" className="mt-1 block text-[#718589]">
              Paste a YouTube or Vimeo https link; clear the field to remove it.
              An uploaded video file below takes priority.
            </span>
          </label>
          <fieldset className="space-y-2 rounded-md bg-[#F4F8F7] p-3">
            <legend className="px-1 text-xs text-[#718589]">
              Download links (https, up to {MAX_RESOURCES})
            </legend>
            {resources.map((r, i) => (
              <div key={i} className="flex items-center gap-2">
                <Input
                  aria-label={`Resource ${i + 1} name`}
                  placeholder="Name"
                  value={r.name}
                  onChange={(e) =>
                    setResources(
                      resources.map((x, j) =>
                        j === i ? { ...x, name: e.target.value } : x,
                      ),
                    )
                  }
                  className="h-9"
                />
                <Input
                  aria-label={`Resource ${i + 1} URL`}
                  placeholder="https://…"
                  value={r.url}
                  onChange={(e) =>
                    setResources(
                      resources.map((x, j) =>
                        j === i ? { ...x, url: e.target.value } : x,
                      ),
                    )
                  }
                  className="h-9"
                />
                <button
                  type="button"
                  aria-label={`Remove resource ${i + 1}`}
                  className="cursor-pointer text-red-600"
                  onClick={() =>
                    setResources(resources.filter((_, j) => j !== i))
                  }
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
            {!resourcesOk && (
              <p role="alert" className="text-xs text-red-600">
                Each download needs a name and an https link.
              </p>
            )}
            {resources.length < MAX_RESOURCES && (
              <button
                type="button"
                className={linkBtn}
                onClick={() =>
                  setResources([...resources, { name: "", url: "" }])
                }
              >
                + Add download link
              </button>
            )}
          </fieldset>
          {pick("video", "Video (MP4, MOV)", "video/mp4,video/quicktime")}
          {pick("resource", "Resource (PDF)", "application/pdf")}
          {pick(
            "thumbnail",
            "Thumbnail image",
            "image/png,image/jpeg,image/webp",
          )}
          <fieldset className="space-y-2 rounded-md bg-[#F4F8F7] p-3">
            <legend className="px-1 text-xs text-[#718589]">
              Assignment (optional)
            </legend>
            <label className="block text-xs">
              Title
              <Input
                value={aTitle}
                onChange={(e) => setATitle(e.target.value)}
                className="mt-1 h-9"
              />
            </label>
            <label className="block text-xs">
              Instructions
              <textarea
                value={aText}
                onChange={(e) => setAText(e.target.value)}
                rows={3}
                className="mt-1 w-full rounded-md border border-[#CDDCDA] p-2 text-sm"
              />
            </label>
            <label className="block text-xs">
              Due date
              <Input
                type="date"
                value={aDue}
                onChange={(e) => setADue(e.target.value)}
                className="mt-1 h-9 w-44"
              />
            </label>
          </fieldset>
          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}
          <Button
            disabled={!name.trim() || !resourcesOk || pending}
            onClick={() => void submit()}
            className="w-full cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D]"
          >
            {pending ? "Saving… (uploads can take a minute)" : "Save lesson"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function QuizPanel({ courseId, lesson }: { courseId: string; lesson: Lesson }) {
  const { addQuiz } = useLessonActions(courseId);
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState<string | null>(null);
  const clean = options.map((o) => o.trim()).filter(Boolean);
  const valid =
    question.trim() && clean.length >= 2 && clean.includes(answer.trim());

  const submit = async () => {
    setError(null);
    try {
      await addQuiz.mutateAsync({
        lessonId: lesson._id,
        question: question.trim(),
        options: clean,
        answer: answer.trim(),
      });
      toast.success("Quiz question added");
      setQuestion("");
      setOptions(["", ""]);
      setAnswer("");
      setOpen(false);
    } catch (e) {
      setError(errorMessage(e, "Could not add the question."));
    }
  };

  return (
    <div className="space-y-2 pl-4">
      {lesson.quizzes.length > 0 && (
        <ol className="list-decimal space-y-1 pl-5 text-xs text-[#354440]">
          {lesson.quizzes.map((q) => (
            <li key={q._id}>
              {q.question}{" "}
              <span className="text-[#718589]">
                ({q.options.length} options)
              </span>
            </li>
          ))}
        </ol>
      )}
      {!open ? (
        <button type="button" className={linkBtn} onClick={() => setOpen(true)}>
          + Add quiz question
        </button>
      ) : (
        <div className="space-y-2 rounded-md bg-[#F4F8F7] p-3">
          <label className="block text-xs">
            Question
            <Input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="mt-1 h-9"
            />
          </label>
          {options.map((o, i) => (
            <Input
              key={i}
              aria-label={`Option ${i + 1}`}
              value={o}
              onChange={(e) =>
                setOptions(
                  options.map((x, j) => (j === i ? e.target.value : x)),
                )
              }
              placeholder={`Option ${i + 1}`}
              className="h-9"
            />
          ))}
          <button
            type="button"
            className={linkBtn}
            onClick={() => setOptions([...options, ""])}
          >
            + Add option
          </button>
          <label className="block text-xs">
            Correct answer
            <select
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              className="mt-1 h-9 w-full rounded-md border border-[#CDDCDA] bg-white px-2 text-sm"
            >
              <option value="">Select the correct option</option>
              {clean.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </label>
          {error && (
            <p role="alert" className="text-xs text-red-600">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={!valid || addQuiz.isPending}
              onClick={() => void submit()}
              className="cursor-pointer bg-[#003B3B] text-white"
            >
              Add question
            </Button>
            <Button size="sm" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Modules, lessons, uploads, assignments and quizzes for one course. */
export default function CourseEditor({ id }: { id: string }) {
  const { data: course, isLoading, error } = useCourse(id);
  const modules = useModuleActions(id);
  const lessons = useLessonActions(id);
  const [newModule, setNewModule] = useState("");
  const [lessonDialog, setLessonDialog] = useState<{
    moduleId: string;
    lesson?: Lesson;
  } | null>(null);

  if (isLoading)
    return <p className="text-sm text-[#718589]">Loading course…</p>;
  if (error || !course)
    return (
      <p role="alert" className="text-sm text-red-600">
        {errorMessage(error, "We couldn't load this course.")}
      </p>
    );

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      toast.success(ok);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <div className="space-y-5">
      <Link href="/courses" className="text-sm text-[#245858] underline">
        ← Back to courses
      </Link>
      <header className={box}>
        <h1 className="text-lg font-semibold text-[#153237]">{course.name}</h1>
        <p className="text-xs text-[#718589]">
          {course.status} · {course.level}. Bookkeepers see published courses
          only, and complete lessons in order.
        </p>
      </header>

      {course.modules.map((m, mi) => (
        <section
          key={m._id}
          className={box}
          aria-label={`Module ${mi + 1}: ${m.name}`}
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[15px] font-medium text-[#153237]">
              Module {mi + 1}: {m.name}
            </h2>
            <div className="flex gap-3">
              <button
                type="button"
                className={linkBtn}
                onClick={() => {
                  const name = window.prompt("Module name", m.name)?.trim();
                  if (name)
                    void run(
                      () => modules.rename.mutateAsync({ id: m._id, name }),
                      "Module renamed",
                    );
                }}
              >
                Rename
              </button>
              <button
                type="button"
                aria-label={`Delete module ${m.name}`}
                className="cursor-pointer text-red-600"
                onClick={() => {
                  if (window.confirm(`Delete “${m.name}” and its lessons?`))
                    void run(
                      () => modules.remove.mutateAsync(m._id),
                      "Module deleted",
                    );
                }}
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          </div>
          <ul className="space-y-3">
            {m.lessons.map((l, li) => (
              <li
                key={l._id}
                className="space-y-2 border-t border-[#EDF0EF] pt-3"
              >
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span>
                    {li + 1}. {l.name}{" "}
                    <span className="text-xs text-[#718589]">
                      · {l.durationMinutes ?? 0} min
                      {l.video || l.videoUrl ? " · video" : ""}
                      {l.resource ? " · resource" : ""}
                      {l.assignmentTitle ? " · assignment" : ""}
                    </span>
                  </span>
                  <span className="flex gap-3">
                    <button
                      type="button"
                      className={linkBtn}
                      onClick={() =>
                        setLessonDialog({ moduleId: m._id, lesson: l })
                      }
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete lesson ${l.name}`}
                      className="cursor-pointer text-red-600"
                      onClick={() => {
                        if (window.confirm(`Delete lesson “${l.name}”?`))
                          void run(
                            () =>
                              lessons.remove.mutateAsync({
                                moduleId: m._id,
                                lessonId: l._id,
                              }),
                            "Lesson deleted",
                          );
                      }}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </span>
                </div>
                <QuizPanel courseId={id} lesson={l} />
              </li>
            ))}
          </ul>
          <Button
            size="sm"
            variant="outline"
            className="cursor-pointer"
            onClick={() => setLessonDialog({ moduleId: m._id })}
          >
            <Plus className="size-4" aria-hidden="true" />
            Add lesson
          </Button>
        </section>
      ))}

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const name = newModule.trim();
          if (name)
            void run(() => modules.add.mutateAsync(name), "Module added").then(
              () => setNewModule(""),
            );
        }}
      >
        <Input
          aria-label="New module name"
          value={newModule}
          onChange={(e) => setNewModule(e.target.value)}
          placeholder="New module name"
          className="h-10 max-w-sm border-[#CDDCDA]"
        />
        <Button
          type="submit"
          disabled={!newModule.trim() || modules.add.isPending}
          className="cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D]"
        >
          Add module
        </Button>
      </form>
      {lessonDialog && (
        <LessonDialog
          key={lessonDialog.lesson?._id ?? `new-${lessonDialog.moduleId}`}
          courseId={id}
          moduleId={lessonDialog.moduleId}
          lesson={lessonDialog.lesson}
          onClose={() => setLessonDialog(null)}
        />
      )}
    </div>
  );
}
