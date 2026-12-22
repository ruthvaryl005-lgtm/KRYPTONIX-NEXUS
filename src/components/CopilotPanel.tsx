"use client";

import { useEffect, useState } from "react";
import { ChatMessageBubble } from "@/components/ChatMessageBubble";
import { ChatLoadingShimmer } from "@/components/ChatLoadingShimmer";

type Thread = {
  id: number;
  title: string;
  createdAt: string;
  updatedAt: string;
};

type Message = {
  id?: number;
  threadId?: number;
  role: "user" | "assistant";
  content: string;
  createdAt?: string;
};

export function CopilotPanel() {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [threadId, setThreadId] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadThread(id: number) {
    setError(null);
    const res = await fetch(`/api/ai/copilot?threadId=${id}`);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to load thread");
      return;
    }
    setThreadId(id);
    setMessages(data.messages || []);
  }

  async function refreshThreads(selectFirst = false) {
    const res = await fetch("/api/ai/copilot");
    const data = await res.json();
    if (!res.ok) return;
    const list: Thread[] = data.threads || [];
    setThreads(list);
    if (selectFirst && list.length > 0 && threadId === null) {
      await loadThread(list[0].id);
    }
  }

  useEffect(() => {
    refreshThreads(true);
  }, []);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = prompt.trim();
    if (!text || loading) return;

    setError(null);
    setPrompt("");
    setLoading(true);
    setMessages((prev) => [...prev, { role: "user", content: text }]);

    try {
      const res = await fetch("/api/ai/copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ threadId, prompt: text }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Copilot request failed");
        return;
      }

      const activeId: number = data.threadId;
      setThreadId(activeId);
      setMessages((prev) => [...prev, { role: "assistant", content: data.reply }]);
      await refreshThreads(false);
    } catch {
      setError("Network error talking to copilot");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-neutral-800 bg-neutral-950 p-4 text-neutral-100">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Inventory Copilot</h2>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={threadId ?? ""}
            onChange={(e) => {
              const val = Number(e.target.value);
              if (val) loadThread(val);
            }}
            className="rounded-lg border border-neutral-700 bg-neutral-900 px-2.5 py-1.5 text-sm"
          >
            <option value="" disabled>
              Select thread
            </option>
            {threads.map((t) => (
              <option key={t.id} value={t.id}>
                #{t.id} — {t.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              setThreadId(null);
              setMessages([]);
            }}
            className="rounded-lg border border-neutral-700 px-3 py-1.5 text-sm hover:bg-neutral-900"
          >
            New chat
          </button>
        </div>
      </div>

      <div className="flex max-h-[420px] flex-col gap-3 overflow-y-auto rounded-lg bg-neutral-900/60 p-3">
        {messages.length === 0 && !loading && (
          <p className="text-sm text-neutral-400">
            Ask about stock levels, KES pricing, 16% VAT, or reorders.
          </p>
        )}
        {messages.map((m, idx) => (
          <ChatMessageBubble key={m.id ?? idx} role={m.role} content={m.content} />
        ))}
        {loading && <ChatLoadingShimmer label="Checking inventory..." />}
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <form onSubmit={handleSend} className="flex gap-2">
        <input
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ask the copilot..."
          className="flex-1 rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm outline-none focus:border-neutral-500"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-black disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </section>
  );
}
