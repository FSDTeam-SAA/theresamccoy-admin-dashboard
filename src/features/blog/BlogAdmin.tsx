"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import DeleteModal from "@/components/deleteModal/DeleteModal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Pill } from "@/features/marketplace/ui";
import { apiRequest, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { MarkdownPreview } from "@/components/markdown-preview";

type Post = {
  _id: string;
  title: string;
  slug: string;
  type: "article" | "resource";
  excerpt?: string;
  body?: string;
  coverUrl?: string;
  resourceUrl?: string;
  category?: string;
  tags?: string[];
  seoTitle?: string;
  seoDescription?: string;
  published: boolean;
  publishedAt?: string;
  updatedAt?: string;
};

export function PostList() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "posts"],
    queryFn: () =>
      apiRequest<Post[]>("/blog/admin/all", { query: { limit: 50 } }),
  });
  const remove = useMutation({
    mutationFn: (id: string) => apiRequest(`/blog/${id}`, { method: "DELETE" }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["admin", "posts"] }),
  });
  const [deleting, setDeleting] = useState<Post | null>(null);
  const rows = data?.data ?? [];
  return (
    <section className="space-y-5">
      <div className="flex justify-end">
        <Button asChild className="bg-[#003B3B] text-white hover:bg-[#00504D]">
          <Link href="/blog/new">
            <Plus className="size-4" aria-hidden="true" />
            New post
          </Link>
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage(error, "We couldn't load posts.")}
        </p>
      ) : isLoading ? (
        <p className="text-sm text-[#718589]">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="rounded-lg bg-white p-8 text-center text-sm text-[#718589]">
          No posts yet.
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map((p) => (
            <li
              key={p._id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E3EAE7] bg-white p-4"
            >
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-[15px] font-medium text-[#153237]">
                  {p.title}
                  <Pill value={p.published ? "active" : "pending"} />
                  <span className="sr-only">
                    {p.published ? "published" : "draft"}
                  </span>
                </p>
                <p className="text-xs text-[#718589]">
                  {p.type} · /{p.slug}
                  {p.category ? ` · ${p.category}` : ""}
                  {p.publishedAt
                    ? ` · published ${formatDate(p.publishedAt)}`
                    : ""}
                </p>
              </div>
              <div className="flex gap-2">
                <Link
                  href={`/blog/${p._id}`}
                  aria-label={`Edit ${p.title}`}
                  className="flex size-9 items-center justify-center rounded-md border border-[#C8DCD6] bg-[#EDF5F2] text-[#00504D]"
                >
                  <Pencil className="size-4" />
                </Link>
                <button
                  type="button"
                  aria-label={`Delete ${p.title}`}
                  onClick={() => setDeleting(p)}
                  className="flex size-9 cursor-pointer items-center justify-center rounded-md border border-red-200 bg-red-50 text-red-600"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <DeleteModal
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this post?"
        description={`“${deleting?.title ?? ""}” will be removed from the website.`}
        onConfirm={async () => {
          if (deleting) {
            await remove.mutateAsync(deleting._id);
            toast.success("Post deleted");
          }
        }}
      />
    </section>
  );
}

const HTTPS = /^https:\/\//i;

function Editor({ initial, id }: { initial: Partial<Post>; id?: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [f, setF] = useState({
    title: initial.title ?? "",
    slug: initial.slug ?? "",
    type: initial.type ?? "article",
    excerpt: initial.excerpt ?? "",
    body: initial.body ?? "",
    coverUrl: initial.coverUrl ?? "",
    resourceUrl: initial.resourceUrl ?? "",
    category: initial.category ?? "",
    tags: (initial.tags ?? []).join(", "),
    seoTitle: initial.seoTitle ?? "",
    seoDescription: initial.seoDescription ?? "",
    published: initial.published ?? false,
  });
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (body: object) =>
      apiRequest(id ? `/blog/${id}` : "/blog", {
        method: id ? "PATCH" : "POST",
        body,
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["admin", "posts"] }),
  });
  const set = (k: keyof typeof f, v: string | boolean) =>
    setF({ ...f, [k]: v });
  const field = "mt-1 h-10 border-[#CDDCDA]";

  const onSave = async () => {
    setError(null);
    if (!f.title.trim()) return setError("Give the post a title.");
    if (
      (f.coverUrl && !HTTPS.test(f.coverUrl)) ||
      (f.resourceUrl && !HTTPS.test(f.resourceUrl))
    )
      return setError("Cover and resource links must start with https://.");
    if (f.type === "resource" && !f.resourceUrl)
      return setError("A resource needs a download link.");
    try {
      await save.mutateAsync({
        title: f.title.trim(),
        ...(f.slug.trim() ? { slug: f.slug.trim() } : {}),
        type: f.type,
        excerpt: f.excerpt.trim(),
        body: f.body,
        coverUrl: f.coverUrl.trim(),
        resourceUrl: f.resourceUrl.trim(),
        category: f.category.trim(),
        tags: f.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        seoTitle: f.seoTitle.trim(),
        seoDescription: f.seoDescription.trim(),
        published: f.published,
      });
      toast.success(f.published ? "Saved and published" : "Saved as a draft");
      router.push("/blog");
    } catch (e) {
      setError(errorMessage(e, "Could not save the post."));
    }
  };

  return (
    <div className="space-y-4">
      <Link href="/blog" className="text-sm text-[#245858] underline">
        ← Back to posts
      </Link>
      <div className="space-y-4 rounded-lg border border-[#E3EAE7] bg-white p-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
          <label className="text-xs">
            Title
            <Input
              value={f.title}
              onChange={(e) => set("title", e.target.value)}
              className={field}
            />
          </label>
          <label className="text-xs">
            Type
            <select
              value={f.type}
              onChange={(e) => set("type", e.target.value)}
              className="mt-1 h-10 w-full rounded-md border border-[#CDDCDA] bg-white px-2 text-sm"
            >
              <option value="article">article</option>
              <option value="resource">resource</option>
            </select>
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-xs">
            Link slug (optional)
            <Input
              value={f.slug}
              onChange={(e) => set("slug", e.target.value)}
              placeholder="made from the title"
              className={field}
            />
          </label>
          <label className="text-xs">
            Category
            <Input
              value={f.category}
              onChange={(e) => set("category", e.target.value)}
              className={field}
            />
          </label>
        </div>
        <label className="block text-xs">
          Excerpt
          <textarea
            value={f.excerpt}
            onChange={(e) => set("excerpt", e.target.value)}
            rows={2}
            maxLength={400}
            className="mt-1 w-full rounded-md border border-[#CDDCDA] p-2 text-sm"
          />
        </label>
        <label className="block text-xs">
          Body (Markdown)
          <textarea
            value={f.body}
            onChange={(e) => set("body", e.target.value)}
            rows={14}
            className="mt-1 w-full rounded-md border border-[#CDDCDA] p-2 font-mono text-sm"
          />
        </label>
        <MarkdownPreview source={f.body} />
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-xs">
            Cover image link (https)
            <Input
              value={f.coverUrl}
              onChange={(e) => set("coverUrl", e.target.value)}
              className={field}
            />
          </label>
          <label className="text-xs">
            Resource download link (https){f.type === "resource" ? " *" : ""}
            <Input
              value={f.resourceUrl}
              onChange={(e) => set("resourceUrl", e.target.value)}
              className={field}
            />
          </label>
        </div>
        <label className="block text-xs">
          Tags (comma separated)
          <Input
            value={f.tags}
            onChange={(e) => set("tags", e.target.value)}
            className={field}
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-xs">
            SEO title
            <Input
              value={f.seoTitle}
              maxLength={70}
              onChange={(e) => set("seoTitle", e.target.value)}
              className={field}
            />
          </label>
          <label className="text-xs">
            SEO description
            <Input
              value={f.seoDescription}
              maxLength={160}
              onChange={(e) => set("seoDescription", e.target.value)}
              className={field}
            />
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={f.published}
            onChange={(e) => set("published", e.target.checked)}
          />
          Published on the website
        </label>
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        <div className="flex gap-3">
          <Button
            disabled={save.isPending}
            onClick={() => void onSave()}
            className="cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D]"
          >
            {save.isPending ? "Saving…" : "Save post"}
          </Button>
          <Button asChild variant="outline">
            <Link href="/blog">Cancel</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

export function PostEditor({ id }: { id?: string }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "post", id],
    queryFn: async () => (await apiRequest<Post>(`/blog/admin/${id}`)).data,
    enabled: !!id,
  });
  if (!id) return <Editor initial={{}} />;
  if (isLoading) return <p className="text-sm text-[#718589]">Loading…</p>;
  if (error || !data)
    return (
      <p role="alert" className="text-sm text-red-600">
        {errorMessage(error, "We couldn't load this post.")}
      </p>
    );
  return <Editor id={id} initial={data} />;
}
