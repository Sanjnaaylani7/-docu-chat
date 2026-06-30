"use client";

import { useCallback, useRef, useState } from "react";
import {
  Upload,
  FileText,
  Trash2,
  Send,
  Sparkles,
  Loader2,
  X,
  BookOpen,
  ChevronDown,
} from "lucide-react";
import Markdown from "@/components/Markdown";
import { topK } from "@/lib/similarity";
import type { Chunk, ScoredChunk } from "@/lib/types";

interface DocInfo {
  source: string;
  pages: number;
  chunks: number;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: ScoredChunk[];
}

const SUGGESTIONS = [
  "Summarize this document in 5 bullet points",
  "What are the key dates or deadlines?",
  "List the main responsibilities mentioned",
  "What does it say about eligibility?",
];

export default function Home() {
  const [chunks, setChunks] = useState<Chunk[]>([]);
  const [docs, setDocs] = useState<DocInfo[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [isAnswering, setIsAnswering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    });
  }, []);

  const handleFiles = useCallback(async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    setIsUploading(true);
    try {
      const form = new FormData();
      Array.from(fileList).forEach((f) => form.append("files", f));

      const res = await fetch("/api/ingest", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to process the PDF.");

      setChunks((prev) => [...prev, ...(data.chunks as Chunk[])]);
      setDocs((prev) => [...prev, ...(data.processed as DocInfo[])]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }, []);

  const clearAll = useCallback(() => {
    setChunks([]);
    setDocs([]);
    setMessages([]);
    setError(null);
  }, []);

  const ask = useCallback(
    async (question: string) => {
      const q = question.trim();
      if (!q || isAnswering) return;
      if (chunks.length === 0) {
        setError("Upload at least one PDF first.");
        return;
      }
      setError(null);
      setInput("");

      const history = messages.map((m) => ({ role: m.role, content: m.content }));
      const userMsg: Message = { id: crypto.randomUUID(), role: "user", content: q };
      const assistantId = crypto.randomUUID();
      setMessages((prev) => [
        ...prev,
        userMsg,
        { id: assistantId, role: "assistant", content: "" },
      ]);
      setIsAnswering(true);
      scrollToBottom();

      try {
        // 1) Embed the query, then rank chunks locally (vectors stay in the browser).
        const embedRes = await fetch("/api/embed", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: q }),
        });
        const embedData = await embedRes.json();
        if (!embedRes.ok) throw new Error(embedData.error || "Failed to embed query.");

        const context = topK(embedData.embedding as number[], chunks, 6, 0.18);

        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, sources: context } : m))
        );

        // 2) Stream the grounded answer.
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: q, context, history }),
        });

        if (!res.ok || !res.body) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Failed to get an answer.");
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let acc = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          acc += decoder.decode(value, { stream: true });
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantId ? { ...m, content: acc } : m))
          );
          scrollToBottom();
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Something went wrong.";
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: `⚠️ ${msg}` } : m
          )
        );
      } finally {
        setIsAnswering(false);
        scrollToBottom();
      }
    },
    [chunks, isAnswering, messages, scrollToBottom]
  );

  const hasDocs = docs.length > 0;

  return (
    <div className="flex h-screen w-full overflow-hidden">
      {/* Sidebar */}
      <aside className="hidden w-80 flex-col border-r border-white/10 bg-slate-900/40 p-5 backdrop-blur-xl md:flex">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-violet-500 shadow-lg shadow-sky-500/20">
            <BookOpen className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-base font-semibold leading-tight">DocuChat</h1>
            <p className="text-xs text-slate-400">Chat with your PDFs</p>
          </div>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleFiles(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`mt-6 cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition ${
            dragOver
              ? "border-sky-400 bg-sky-400/10"
              : "border-white/15 hover:border-white/30 hover:bg-white/5"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            multiple
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
          {isUploading ? (
            <Loader2 className="mx-auto h-7 w-7 animate-spin text-sky-400" />
          ) : (
            <Upload className="mx-auto h-7 w-7 text-slate-300" />
          )}
          <p className="mt-2 text-sm font-medium">
            {isUploading ? "Processing…" : "Drop PDFs or click to upload"}
          </p>
          <p className="mt-1 text-xs text-slate-400">Up to 15 MB each</p>
        </div>

        {error && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-300">
            <X className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-5 flex-1 overflow-y-auto">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Documents ({docs.length})
            </span>
            {hasDocs && (
              <button
                onClick={clearAll}
                className="flex items-center gap-1 text-xs text-slate-400 transition hover:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear
              </button>
            )}
          </div>
          {!hasDocs && (
            <p className="text-xs text-slate-500">No documents yet.</p>
          )}
          <ul className="space-y-2">
            {docs.map((d) => (
              <li
                key={d.source}
                className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/5 p-2.5"
              >
                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium" title={d.source}>
                    {d.source}
                  </p>
                  <p className="text-xs text-slate-400">
                    {d.pages} pages · {d.chunks} chunks
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-4 border-t border-white/10 pt-3 text-center text-xs text-slate-500">
          Built by{" "}
          <span className="font-medium text-slate-300">Sanjna Aylani</span>
        </div>
      </aside>

      {/* Main */}
      <main className="flex flex-1 flex-col">
        {/* Mobile header */}
        <header className="flex items-center justify-between border-b border-white/10 px-4 py-3 md:hidden">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-sky-400" />
            <span className="font-semibold">DocuChat</span>
          </div>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-sm"
          >
            <Upload className="h-4 w-4" /> Upload
          </button>
        </header>

        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-6 md:px-8">
          <div className="mx-auto max-w-3xl">
            {messages.length === 0 ? (
              <EmptyState
                hasDocs={hasDocs}
                onPick={(s) => ask(s)}
                onUpload={() => fileInputRef.current?.click()}
              />
            ) : (
              <div className="space-y-6">
                {messages.map((m) => (
                  <MessageBubble key={m.id} message={m} />
                ))}
                {isAnswering &&
                  messages[messages.length - 1]?.content === "" && (
                    <div className="flex items-center gap-2 text-sm text-slate-400">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Searching your documents…
                    </div>
                  )}
              </div>
            )}
          </div>
        </div>

        {/* Composer */}
        <div className="border-t border-white/10 bg-slate-950/60 px-4 py-4 backdrop-blur-xl md:px-8">
          <div className="mx-auto max-w-3xl">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                ask(input);
              }}
              className="flex items-end gap-2 rounded-2xl border border-white/15 bg-white/5 p-2 focus-within:border-sky-400/60"
            >
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    ask(input);
                  }
                }}
                rows={1}
                placeholder={
                  hasDocs
                    ? "Ask anything about your documents…"
                    : "Upload a PDF to get started…"
                }
                className="max-h-40 flex-1 resize-none bg-transparent px-3 py-2 text-sm outline-none placeholder:text-slate-500"
              />
              <button
                type="submit"
                disabled={isAnswering || !input.trim()}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-violet-500 text-white shadow-lg shadow-sky-500/20 transition disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isAnswering ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </form>
            <p className="mt-2 text-center text-xs text-slate-500">
              Answers are grounded in your documents with citations. DocuChat
              won&apos;t make things up.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

function EmptyState({
  hasDocs,
  onPick,
  onUpload,
}: {
  hasDocs: boolean;
  onPick: (s: string) => void;
  onUpload: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-violet-500 shadow-xl shadow-sky-500/20">
        <Sparkles className="h-8 w-8 text-white" />
      </div>
      <h2 className="mt-6 text-2xl font-semibold">
        {hasDocs ? "Ask anything about your PDFs" : "Upload a PDF to begin"}
      </h2>
      <p className="mt-2 max-w-md text-sm text-slate-400">
        DocuChat reads your documents and answers with citations to the exact
        pages — strictly grounded, no hallucinations.
      </p>

      {!hasDocs ? (
        <button
          onClick={onUpload}
          className="mt-6 flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-medium transition hover:bg-white/15"
        >
          <Upload className="h-4 w-4" /> Upload PDF
        </button>
      ) : (
        <div className="mt-6 grid w-full max-w-lg gap-2 sm:grid-cols-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => onPick(s)}
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-left text-sm transition hover:border-sky-400/50 hover:bg-white/10"
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function MessageBubble({ message }: { message: Message }) {
  const isUser = message.role === "user";
  return (
    <div className={`flex animate-fade-in ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[85%] ${isUser ? "order-2" : ""}`}>
        <div
          className={`rounded-2xl px-4 py-3 ${
            isUser
              ? "bg-gradient-to-br from-sky-500 to-violet-600 text-white"
              : "border border-white/10 bg-white/5"
          }`}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap text-[15px] leading-relaxed">
              {message.content}
            </p>
          ) : (
            <Markdown content={message.content} />
          )}
        </div>
        {!isUser && message.sources && message.sources.length > 0 && (
          <Sources sources={message.sources} />
        )}
      </div>
    </div>
  );
}

function Sources({ sources }: { sources: ScoredChunk[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-2">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 text-xs font-medium text-slate-400 transition hover:text-slate-200"
      >
        <BookOpen className="h-3.5 w-3.5" />
        {sources.length} source{sources.length > 1 ? "s" : ""}
        <ChevronDown
          className={`h-3.5 w-3.5 transition ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <ul className="mt-2 space-y-2">
          {sources.map((s, i) => (
            <li
              key={i}
              className="rounded-lg border border-white/10 bg-slate-900/60 p-2.5 text-xs"
            >
              <div className="mb-1 flex items-center justify-between text-slate-400">
                <span className="font-medium text-slate-300">
                  [{i + 1}] {s.source} · p.{s.page}
                </span>
                <span>{(s.score * 100).toFixed(0)}% match</span>
              </div>
              <p className="line-clamp-3 text-slate-400">{s.text}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
