"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError, apiRequest, errorMessage } from "@/lib/api";
import { MarkdownPreview } from "@/components/markdown-preview";
import { cn } from "@/lib/utils";
import { PAGE_GUIDE, type SectionGuide } from "./page-guide";

export const SLUGS = [
  "home",
  "about",
  "training",
  "apply",
  "contact",
  "services",
  "faq",
  "privacy",
  "terms",
] as const;
type Slug = (typeof SLUGS)[number];

type Item = {
  title: string;
  description?: string;
  imageUrl?: string;
  linkUrl?: string;
};
type Section = {
  key: string;
  title: string;
  description?: string;
  imageUrl?: string;
  items: Item[];
};
type Page = { published: boolean; sections: Section[] };

const HTTPS = /^https:\/\//i;
const fieldCls = "mt-1 h-9 border-[#CDDCDA]";

/** Page content edited here is served to the public website (published pages only). */
function PageForm({ slug, initial }: { slug: Slug; initial: Page }) {
  const queryClient = useQueryClient();
  const [page, setPage] = useState<Page>(initial);
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (p: Page) =>
      apiRequest(`/content/admin/${slug}`, {
        method: "PUT",
        body: { published: p.published, sections: p.sections.map(clean) },
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["admin", "cms", slug] }),
  });

  const setSection = (i: number, patch: Partial<Section>) =>
    setPage({
      ...page,
      sections: page.sections.map((s, j) => (j === i ? { ...s, ...patch } : s)),
    });
  const setItem = (si: number, ii: number, patch: Partial<Item>) =>
    setSection(si, {
      items: page.sections[si].items.map((x, j) =>
        j === ii ? { ...x, ...patch } : x,
      ),
    });

  const problem = (): string | null => {
    const keys = new Set<string>();
    for (const s of page.sections) {
      if (!s.key.trim() || !s.title.trim())
        return "Every section needs a key and a title.";
      if (keys.has(s.key)) return `Section key “${s.key}” is used twice.`;
      keys.add(s.key);
      if (s.imageUrl && !HTTPS.test(s.imageUrl))
        return `Section “${s.title}”: image must be an https:// link.`;
      for (const it of s.items) {
        if (!it.title.trim())
          return `Section “${s.title}” has an item without a title.`;
        if (
          (it.imageUrl && !HTTPS.test(it.imageUrl)) ||
          (it.linkUrl && !HTTPS.test(it.linkUrl))
        )
          return `Section “${s.title}”: links and images must start with https://.`;
      }
    }
    return null;
  };

  const onSave = async () => {
    const p = problem();
    setError(p);
    if (p) return;
    try {
      await save.mutateAsync(page);
      toast.success(
        page.published
          ? "Saved and live on the website"
          : "Saved as a draft (not shown on the website)",
      );
    } catch (e) {
      setError(errorMessage(e, "Could not save the page."));
    }
  };

  const guide = PAGE_GUIDE[slug] ?? [];
  const addKnown = (g: SectionGuide) =>
    setPage({
      ...page,
      sections: [
        ...page.sections,
        {
          key: g.key,
          title: g.label,
          items: (g.items ?? []).map((i) => ({ ...i })),
        },
      ],
    });

  return (
    <div className="space-y-4">
      {guide.length > 0 && (
        <aside
          aria-label="Sections the website reads"
          className="rounded-lg border border-[#CDDCDA] bg-[#F4F8F7] p-4 text-sm"
        >
          <p className="font-medium text-[#003B3B]">
            Sections the website reads on this page
          </p>
          <ul className="mt-2 space-y-2">
            {guide.map((g) => {
              const present = page.sections.some((s) => s.key === g.key);
              return (
                <li key={g.key} className="flex flex-wrap items-start gap-2">
                  <code className="rounded bg-white px-1.5 py-0.5 text-xs">
                    {g.key}
                  </code>
                  <span className="flex-1 text-[#4d5a6d]">
                    <strong className="text-[#003B3B]">{g.label}.</strong>{" "}
                    {g.help}
                  </span>
                  {present ? (
                    <span className="text-xs text-[#245858]">Added</span>
                  ) : (
                    <button
                      type="button"
                      className="cursor-pointer text-xs text-[#245858] underline"
                      onClick={() => addKnown(g)}
                    >
                      Add {g.label}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-[#718589]">
            Descriptions support Markdown: **bold**, *italic*, lists, headings
            and [links](https://example.com).
          </p>
        </aside>
      )}
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={page.published}
          onChange={(e) => setPage({ ...page, published: e.target.checked })}
        />
        Published (visitors see this content instead of the built-in text)
      </label>
      {page.sections.map((s, si) => (
        <section
          key={si}
          className="space-y-3 rounded-lg border border-[#E3EAE7] bg-white p-4"
          aria-label={`Section ${s.title || si + 1}`}
        >
          <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
            <label className="text-xs">
              Key
              <Input
                value={s.key}
                onChange={(e) => setSection(si, { key: e.target.value })}
                className={fieldCls}
              />
            </label>
            <label className="text-xs">
              Title
              <Input
                value={s.title}
                onChange={(e) => setSection(si, { title: e.target.value })}
                className={fieldCls}
              />
            </label>
          </div>
          <label className="block text-xs">
            Description (Markdown)
            <textarea
              value={s.description ?? ""}
              onChange={(e) => setSection(si, { description: e.target.value })}
              rows={s.key === "body" ? 14 : 3}
              className="mt-1 w-full rounded-md border border-[#CDDCDA] p-2 text-sm"
            />
          </label>
          <MarkdownPreview source={s.description ?? ""} />
          <label className="block text-xs">
            Image link (https)
            <Input
              value={s.imageUrl ?? ""}
              onChange={(e) => setSection(si, { imageUrl: e.target.value })}
              className={fieldCls}
            />
          </label>
          {s.items.map((it, ii) => (
            <div key={ii} className="space-y-2 rounded-md bg-[#F4F8F7] p-3">
              <div className="flex gap-2">
                <Input
                  aria-label={`Item ${ii + 1} title`}
                  placeholder="Item title"
                  value={it.title}
                  onChange={(e) => setItem(si, ii, { title: e.target.value })}
                  className="h-9"
                />
                <button
                  type="button"
                  aria-label={`Remove item ${ii + 1}`}
                  className="cursor-pointer text-red-600"
                  onClick={() =>
                    setSection(si, {
                      items: s.items.filter((_, j) => j !== ii),
                    })
                  }
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
              <textarea
                aria-label={`Item ${ii + 1} description`}
                placeholder="Description"
                value={it.description ?? ""}
                onChange={(e) =>
                  setItem(si, ii, { description: e.target.value })
                }
                rows={2}
                className="w-full rounded-md border border-[#CDDCDA] p-2 text-sm"
              />
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  aria-label={`Item ${ii + 1} image`}
                  placeholder="Image link (https)"
                  value={it.imageUrl ?? ""}
                  onChange={(e) =>
                    setItem(si, ii, { imageUrl: e.target.value })
                  }
                  className="h-9"
                />
                <Input
                  aria-label={`Item ${ii + 1} link`}
                  placeholder="Link (https)"
                  value={it.linkUrl ?? ""}
                  onChange={(e) => setItem(si, ii, { linkUrl: e.target.value })}
                  className="h-9"
                />
              </div>
            </div>
          ))}
          <div className="flex gap-4 text-xs">
            <button
              type="button"
              className="cursor-pointer text-[#245858] underline"
              onClick={() =>
                setSection(si, { items: [...s.items, { title: "" }] })
              }
            >
              + Add item
            </button>
            <button
              type="button"
              className="cursor-pointer text-red-600 underline"
              onClick={() =>
                setPage({
                  ...page,
                  sections: page.sections.filter((_, j) => j !== si),
                })
              }
            >
              Remove section
            </button>
          </div>
        </section>
      ))}
      <Button
        variant="outline"
        className="cursor-pointer"
        onClick={() =>
          setPage({
            ...page,
            sections: [
              ...page.sections,
              {
                key: `section_${page.sections.length + 1}`,
                title: "",
                items: [],
              },
            ],
          })
        }
      >
        <Plus className="size-4" aria-hidden="true" />
        Add section
      </Button>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <div>
        <Button
          disabled={save.isPending}
          onClick={() => void onSave()}
          className="cursor-pointer bg-[#003B3B] text-white hover:bg-[#00504D]"
        >
          {save.isPending ? "Saving…" : "Save page"}
        </Button>
      </div>
    </div>
  );
}

/** Empty optional strings would fail the https validation; drop them. */
const clean = (s: Section): Section => ({
  key: s.key.trim(),
  title: s.title.trim(),
  description: s.description?.trim() || undefined,
  imageUrl: s.imageUrl?.trim() || undefined,
  items: s.items.map((i) => ({
    title: i.title.trim(),
    description: i.description?.trim() || undefined,
    imageUrl: i.imageUrl?.trim() || undefined,
    linkUrl: i.linkUrl?.trim() || undefined,
  })),
});

export default function CmsEditor() {
  const [slug, setSlug] = useState<Slug>("home");
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin", "cms", slug],
    queryFn: async (): Promise<Page> => {
      try {
        const res = await apiRequest<Page>(`/content/admin/${slug}`);
        return {
          published: !!res.data.published,
          sections: res.data.sections ?? [],
        };
      } catch (e) {
        if (e instanceof ApiError && e.status === 404)
          return { published: false, sections: [] };
        throw e;
      }
    },
  });

  return (
    <section className="space-y-5">
      <div role="tablist" aria-label="Page" className="flex flex-wrap gap-2">
        {SLUGS.map((s) => (
          <button
            key={s}
            role="tab"
            aria-selected={slug === s}
            onClick={() => setSlug(s)}
            className={cn(
              "cursor-pointer rounded-full border px-3 py-1.5 text-xs capitalize",
              slug === s
                ? "border-[#003B3B] bg-[#003B3B] text-white"
                : "border-[#CDDCDA] text-[#245858] hover:bg-[#E8EEEE]",
            )}
          >
            {s}
          </button>
        ))}
      </div>
      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {errorMessage(error, "We couldn't load this page.")}
        </p>
      ) : isLoading || !data ? (
        <p className="text-sm text-[#718589]">Loading…</p>
      ) : (
        <PageForm key={slug} slug={slug} initial={data} />
      )}
    </section>
  );
}
