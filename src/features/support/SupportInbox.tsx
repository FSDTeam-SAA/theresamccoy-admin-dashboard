"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiRequest, errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useRealtime } from "@/provider/RealtimeProvider";

type Thread = {
  _id: string;
  unreadCount: number;
  lastMessage: { text: string; createdAt: string; fromAdmin: boolean };
  user?: {
    firstName?: string;
    lastName?: string;
    email?: string;
    role?: string;
  } | null;
};
type Message = {
  _id: string;
  text: string;
  fromAdmin: boolean;
  readAt?: string;
  createdAt: string;
};

const nameOf = (t: Thread) =>
  [t.user?.firstName, t.user?.lastName].filter(Boolean).join(" ") ||
  t.user?.email ||
  "Unknown user";
/** Poll only while the tab is visible; the socket pushes changes when connected. */
const POLL = { refetchIntervalInBackground: false } as const;
/** Slow safety-net poll while the socket is up; the original cadence otherwise. */
const FALLBACK_MS = 60_000;
export const pollInterval = (connected: boolean, offlineMs: number) =>
  connected ? FALLBACK_MS : offlineMs;

function Thread({ thread }: { thread: Thread }) {
  const queryClient = useQueryClient();
  const { connected } = useRealtime();
  const messages = useQuery({
    queryKey: ["admin", "support", thread._id],
    queryFn: async () =>
      (await apiRequest<Message[]>(`/support/admin/${thread._id}`)).data,
    refetchInterval: pollInterval(connected, 5_000),
    ...POLL,
  });
  const ordered = [...(messages.data ?? [])].reverse();
  const newestUserMsg = (messages.data ?? []).find(
    (m) => !m.fromAdmin && !m.readAt,
  );
  const read = useMutation({
    mutationFn: (through: string) =>
      apiRequest(`/support/admin/${thread._id}/read`, {
        method: "PATCH",
        body: { through },
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["admin", "support-inbox"] }),
  });
  const send = useMutation({
    mutationFn: (text: string) =>
      apiRequest(`/support/admin/${thread._id}`, {
        method: "POST",
        body: { text },
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["admin", "support"] }),
  });
  const [draft, setDraft] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const marked = useRef<string | null>(null);

  useEffect(() => {
    if (newestUserMsg && marked.current !== newestUserMsg._id) {
      marked.current = newestUserMsg._id;
      read.mutate(newestUserMsg._id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newestUserMsg?._id]);
  useEffect(() => {
    end.current?.scrollIntoView?.({ block: "end" });
  }, [ordered.length]);

  const onSend = async () => {
    const text = draft.trim();
    if (!text) return;
    try {
      await send.mutateAsync(text);
      setDraft("");
    } catch (e) {
      toast.error(errorMessage(e, "Your reply wasn't sent."));
    }
  };

  return (
    <div className="flex h-full min-h-[420px] flex-col rounded-lg border border-[#E3EAE7] bg-white">
      <header className="border-b border-[#E3EAE7] p-4">
        <h2 className="text-sm font-semibold text-[#153237]">
          {nameOf(thread)}
        </h2>
        <p className="text-xs text-[#718589]">
          {thread.user?.email} · {thread.user?.role}
        </p>
      </header>
      <div
        role="log"
        aria-live="polite"
        aria-label={`Conversation with ${nameOf(thread)}`}
        className="flex-1 space-y-3 overflow-y-auto p-4"
      >
        {messages.isLoading ? (
          <p className="text-sm text-[#718589]">Loading…</p>
        ) : messages.error ? (
          <p role="alert" className="text-sm text-red-600">
            {errorMessage(messages.error)}
          </p>
        ) : (
          ordered.map((m) => (
            <div
              key={m._id}
              className={cn(
                "flex",
                m.fromAdmin ? "justify-end" : "justify-start",
              )}
            >
              <p
                className={cn(
                  "max-w-[75%] rounded-xl px-3 py-2 text-sm whitespace-pre-wrap",
                  m.fromAdmin
                    ? "bg-[#003B3B] text-white"
                    : "bg-[#E8EEEE] text-[#153237]",
                )}
              >
                {m.text}
              </p>
            </div>
          ))
        )}
        <div ref={end} />
      </div>
      <form
        className="flex gap-2 border-t border-[#E3EAE7] p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void onSend();
        }}
      >
        <label className="sr-only" htmlFor="reply">
          Reply
        </label>
        <textarea
          id="reply"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void onSend();
            }
          }}
          rows={2}
          maxLength={5000}
          className="flex-1 resize-none rounded-md border border-[#CDDCDA] p-2 text-sm"
          placeholder="Write a reply…"
        />
        <Button
          type="submit"
          disabled={!draft.trim() || send.isPending}
          className="cursor-pointer self-end bg-[#003B3B] text-white hover:bg-[#00504D]"
        >
          Send
        </Button>
      </form>
    </div>
  );
}

/** Platform Support: every user conversation, newest first, with unread counts. */
export default function SupportInbox() {
  const { connected } = useRealtime();
  const inbox = useQuery({
    queryKey: ["admin", "support-inbox"],
    queryFn: async () =>
      (await apiRequest<Thread[]>("/support/admin/inbox")).data,
    refetchInterval: pollInterval(connected, 20_000),
    ...POLL,
  });
  const [selected, setSelected] = useState<string | null>(null);
  const threads = inbox.data ?? [];
  const active = threads.find((t) => t._id === selected);

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
      <nav
        aria-label="Support conversations"
        className="max-h-[70vh] overflow-y-auto rounded-lg border border-[#E3EAE7] bg-white"
      >
        {inbox.isLoading ? (
          <p className="p-4 text-sm text-[#718589]">Loading…</p>
        ) : inbox.error ? (
          <p role="alert" className="p-4 text-sm text-red-600">
            {errorMessage(inbox.error, "We couldn't load the inbox.")}
          </p>
        ) : threads.length === 0 ? (
          <p className="p-4 text-sm text-[#718589]">
            No support conversations yet.
          </p>
        ) : (
          <ul>
            {threads.map((t) => (
              <li key={t._id}>
                <button
                  type="button"
                  onClick={() => setSelected(t._id)}
                  aria-current={t._id === selected ? "true" : undefined}
                  className={cn(
                    "flex w-full cursor-pointer flex-col gap-1 border-b border-[#EDF0EF] p-3 text-left hover:bg-[#FAFCFB]",
                    t._id === selected && "bg-[#E8EEEE]",
                  )}
                >
                  <span className="flex items-center justify-between gap-2 text-sm text-[#153237]">
                    <span className="truncate">{nameOf(t)}</span>
                    {t.unreadCount > 0 && (
                      <span className="rounded-full bg-[#003B3B] px-2 py-0.5 text-[10px] text-white">
                        {t.unreadCount} new
                      </span>
                    )}
                  </span>
                  <span className="truncate text-xs text-[#718589]">
                    {t.lastMessage.fromAdmin ? "You: " : ""}
                    {t.lastMessage.text}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </nav>
      {active ? (
        <Thread key={active._id} thread={active} />
      ) : (
        <p className="rounded-lg border border-dashed border-[#CDDCDA] p-8 text-center text-sm text-[#718589]">
          Select a conversation to read and reply.
        </p>
      )}
    </div>
  );
}
