"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { safeRandomId } from "@/lib/id";
import { MedgridLogo } from "@/components/brand/MedgridLogo";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Layers,
  Loader2,
  Maximize2,
  MessageSquare,
  Minimize2,
  Pill,
  Receipt,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";

interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  thinking?: string;
  statusLabel?: string;
  error?: string;
  keyMissing?: boolean;
}

interface QuickPrompt {
  label: string;
  prompt: string;
}

function getHeadingIcon(title: string) {
  const lower = title.toLowerCase();
  if (/batch|fefo|expiry|stock/.test(lower)) {
    return <Layers className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />;
  }
  if (/alert|warn|expired|low/.test(lower)) {
    return <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />;
  }
  if (/invoice|bill|gst|total|tax|price/.test(lower)) {
    return <Receipt className="h-4 w-4 shrink-0 text-[var(--clinical-blue)]" />;
  }
  return <Pill className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />;
}

function renderStatusChip(raw: string, key: number): React.ReactNode | null {
  const clean = raw.replace(/[()*]/g, "").trim().toLowerCase();
  if (clean === "expired") {
    return (
      <span
        key={key}
        className="ml-1 inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700"
      >
        <ShieldAlert className="h-3 w-3" />
        Expired
      </span>
    );
  }
  if (clean === "near expiry" || clean === "near-expiry") {
    return (
      <span
        key={key}
        className="ml-1 inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800"
      >
        <AlertTriangle className="h-3 w-3" />
        Near Expiry
      </span>
    );
  }
  if (clean === "valid" || clean === "in stock") {
    return (
      <span
        key={key}
        className="ml-1 inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700"
      >
        <CheckCircle2 className="h-3 w-3" />
        {clean === "valid" ? "Valid" : "In Stock"}
      </span>
    );
  }
  if (clean === "low stock" || clean === "out of stock") {
    return (
      <span
        key={key}
        className="ml-1 inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800"
      >
        <AlertTriangle className="h-3 w-3" />
        {clean === "low stock" ? "Low Stock" : "Out of Stock"}
      </span>
    );
  }
  return null;
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*\([^)]+\)\*|\*[^*\n]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[var(--ink-primary)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="font-mono rounded-md border border-[var(--border-subtle)] bg-[var(--bg-muted)] px-1.5 py-0.5 text-[12px] font-medium text-[var(--ink-primary)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("*(") && part.endsWith(")*")) {
      const chip = renderStatusChip(part, idx);
      if (chip) return chip;
      return (
        <em key={idx} className="italic text-[var(--ink-secondary)]">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      const chip = renderStatusChip(part, idx);
      if (chip) return chip;
      return (
        <em key={idx} className="italic text-[var(--ink-secondary)]">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());
}

function FormattedReply({ text }: { text: string }) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Markdown Table block
    if (
      trimmed.startsWith("|") &&
      i + 1 < lines.length &&
      /^\|?[\s:-]+\|/.test(lines[i + 1].trim())
    ) {
      const header = parseTableRow(trimmed);
      i += 2;
      const bodyRows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        bodyRows.push(parseTableRow(lines[i]));
        i++;
      }
      blocks.push(
        <div
          key={`tbl-${i}`}
          className="my-2 overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-white"
        >
          <table className="w-full text-left text-[12px]">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)] text-[var(--ink-secondary)]">
              <tr>
                {header.map((col, ci) => (
                  <th key={ci} className="px-3 py-2 font-semibold">
                    {renderInlineFormatting(col)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {bodyRows.map((row, ri) => (
                <tr key={ri}>
                  {header.map((_, ci) => (
                    <td key={ci} className="tabular-nums px-3 py-2 text-[var(--ink-primary)]">
                      {renderInlineFormatting(row[ci] ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Heading (# through ######)
    const headingMatch = trimmed.match(/^#{1,6}\s+(.+)$/);
    if (headingMatch) {
      const title = headingMatch[1];
      blocks.push(
        <div
          key={`h-${i}`}
          className={`flex items-center gap-2 border-b border-[var(--border-subtle)] pb-1.5 ${
            blocks.length > 0 ? "mt-3.5" : "mt-0.5"
          }`}
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--bg-muted)]">
            {getHeadingIcon(title)}
          </span>
          <h3 className="text-[14px] font-bold tracking-tight text-[var(--ink-primary)]">
            {renderInlineFormatting(title)}
          </h3>
        </div>
      );
      i++;
      continue;
    }

    // Numbered batch/item line (1. ...)
    const numMatch = raw.match(/^\s*(\d+)\.\s+(.+)$/);
    if (numMatch) {
      blocks.push(
        <div
          key={`n-${i}`}
          className="mt-2.5 flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5"
        >
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent-primary)] text-[11px] font-bold text-white">
            {numMatch[1]}
          </span>
          <div className="text-[13.5px] font-medium text-[var(--ink-primary)]">
            {renderInlineFormatting(numMatch[2])}
          </div>
        </div>
      );
      i++;
      continue;
    }

    // Bullet / nested bullet line (- or *)
    const bulletMatch = raw.match(/^(\s*)[-*]\s+(.+)$/);
    if (bulletMatch) {
      const isNested = bulletMatch[1].length >= 2;
      blocks.push(
        <div
          key={`b-${i}`}
          className={`flex items-start gap-2.5 ${isNested ? "pl-5" : "pl-1"}`}
        >
          <span
            className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${
              isNested ? "bg-[var(--ink-muted)]" : "bg-[var(--accent-primary)]"
            }`}
          />
          <span className="leading-relaxed text-[var(--ink-primary)]">
            {renderInlineFormatting(bulletMatch[2])}
          </span>
        </div>
      );
      i++;
      continue;
    }

    // Regular paragraph
    blocks.push(
      <p key={`p-${i}`} className="leading-relaxed text-[var(--ink-primary)]">
        {renderInlineFormatting(trimmed)}
      </p>
    );
    i++;
  }

  return <div className="space-y-1.5 text-[14px] leading-relaxed">{blocks}</div>;
}

export function AssistantWidget({ role }: { role: "admin" | "staff" | "customer" }) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [showQuickChips, setShowQuickChips] = useState(false);
  const [expandedThinking, setExpandedThinking] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const quickPrompts: QuickPrompt[] = useMemo(() => {
    if (role === "customer") {
      return [
        {
          label: "Medicine info & usage",
          prompt: "Explain common uses and safety precautions for Paracetamol 650mg.",
        },
        {
          label: "Check availability",
          prompt: "Is Dolo 650 available in stock right now?",
        },
      ];
    }
    return [
      {
        label: "Expiry & low stock",
        prompt: "Check all expired, near-expiry, and low-stock medicines right now.",
      },
      {
        label: "Dolo 650 FEFO stock",
        prompt: "Check live stock, nearest expiry batch, and GST rate for Dolo 650.",
      },
      role === "admin"
        ? {
            label: "Today's bills & revenue",
            prompt: "Give me today's store summary, invoice count, and sales vs purchase totals.",
          }
        : {
            label: "Recent shift bills",
            prompt: "Show the latest sales invoices and their GST breakdown.",
          },
      {
        label: "Drug counseling guide",
        prompt: "Key counseling points & interactions to check when dispensing Azithromycin vs Amoxicillin.",
      },
    ];
  }, [role]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.altKey && e.key === "/") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape" && open) {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
      if (nearBottom) {
        el.scrollTop = el.scrollHeight;
      }
    }
  }, [messages, streaming]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  function resetChat() {
    abortRef.current?.abort();
    setStreaming(false);
    setMessages([]);
    setExpandedThinking({});
    setShowQuickChips(false);
  }

  async function sendMessage(rawText?: string) {
    const text = (rawText ?? input).trim();
    if (!text || streaming) return;

    setInput("");
    setShowQuickChips(false);

    const userMsg: ChatMessage = {
      id: safeRandomId(),
      role: "user",
      text,
    };
    const botId = safeRandomId();
    const botPlaceholder: ChatMessage = {
      id: botId,
      role: "model",
      text: "",
      thinking: "",
      statusLabel: "Connecting to Medgrid Copilot...",
    };

    const historyForApi = [...messages, userMsg]
      .filter((m) => m.text.trim().length > 0 && !m.error)
      .slice(-28)
      .map((m) => ({
        role: m.role,
        text: m.role === "model" ? m.text.slice(0, 8000) : m.text.slice(0, 2000),
      }));

    setMessages((prev) => [...prev, userMsg, botPlaceholder]);
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;
    let sawTerminalEvent = false;

    try {
      const res = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: historyForApi }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        setMessages((prev) =>
          prev.map((m) =>
            m.id === botId
              ? {
                  ...m,
                  statusLabel: undefined,
                  error: data.error ?? "Unable to reach Medgrid Copilot right now.",
                  keyMissing: data.code === "API_KEY_MISSING",
                }
              : m
          )
        );
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let sepIdx = buffer.indexOf("\n\n");
        while (sepIdx !== -1) {
          const rawEvent = buffer.slice(0, sepIdx);
          buffer = buffer.slice(sepIdx + 2);
          sepIdx = buffer.indexOf("\n\n");

          const lines = rawEvent.split("\n");
          let eventName = "message";
          let dataLine = "";
          for (const line of lines) {
            if (line.startsWith("event:")) eventName = line.slice(6).trim();
            else if (line.startsWith("data:")) dataLine += line.slice(5).trim();
          }

          if (!dataLine) continue;
          let payload: Record<string, unknown> = {};
          try {
            payload = JSON.parse(dataLine);
          } catch {
            continue;
          }

          if (eventName === "status") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === botId ? { ...m, statusLabel: String(payload.text ?? "") } : m
              )
            );
          } else if (eventName === "thinking") {
            const chunk = String(payload.text ?? "");
            setMessages((prev) =>
              prev.map((m) =>
                m.id === botId
                  ? {
                      ...m,
                      thinking: `${m.thinking ?? ""}${chunk}`,
                      statusLabel: m.statusLabel || "Thinking...",
                    }
                  : m
              )
            );
          } else if (eventName === "delta") {
            const chunk = String(payload.text ?? "");
            setMessages((prev) =>
              prev.map((m) =>
                m.id === botId
                  ? { ...m, text: `${m.text}${chunk}`, statusLabel: undefined }
                  : m
              )
            );
          } else if (eventName === "error") {
            sawTerminalEvent = true;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === botId
                  ? {
                      ...m,
                      statusLabel: undefined,
                      error: String(payload.error ?? "Response interrupted."),
                    }
                  : m
              )
            );
          } else if (eventName === "done") {
            sawTerminalEvent = true;
            setMessages((prev) =>
              prev.map((m) => (m.id === botId ? { ...m, statusLabel: undefined } : m))
            );
          }
        }
      }

      if (!sawTerminalEvent) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === botId
              ? {
                  ...m,
                  statusLabel: undefined,
                  error: m.text
                    ? undefined
                    : "Stream ended unexpectedly before completing the reply.",
                }
              : m
          )
        );
      }
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === botId
              ? {
                  ...m,
                  statusLabel: undefined,
                  error: "Connection interrupted while streaming response.",
                }
              : m
          )
        );
      }
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setStreaming(false);
      }
    }
  }

  return (
    <div className="no-print fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      {open ? (
        <section
          aria-label="Medgrid Copilot chat window"
          className={`flex flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-white shadow-2xl transition-all duration-200 ${
            expanded
              ? "h-[82vh] max-h-[calc(100vh-6rem)] w-[calc(100vw-2rem)] sm:w-[700px]"
              : "h-[640px] max-h-[calc(100vh-6.5rem)] w-[calc(100vw-2rem)] sm:w-[490px]"
          }`}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[var(--rail-border)] bg-[var(--rail-bg)] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <MedgridLogo className="h-9 w-9 shrink-0" tone="emerald" />
              <div>
                <p className="text-sm font-bold tracking-tight">
                  Medgrid Copilot
                </p>
                <p className="text-xs text-[var(--rail-muted)]">
                  {streaming ? "Working on your request..." : "Pharmacy, FEFO Stock & GST Help"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                title={expanded ? "Compact view" : "Expand chat window"}
                aria-label={expanded ? "Compact chat window" : "Expand chat window"}
                className="hidden cursor-pointer rounded-md p-1.5 text-[var(--rail-muted)] transition-colors hover:bg-[var(--rail-surface)] hover:text-white sm:inline-flex"
              >
                {expanded ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
              </button>
              {messages.length > 0 ? (
                <button
                  type="button"
                  onClick={resetChat}
                  aria-label="New conversation"
                  title="New conversation"
                  className="cursor-pointer rounded-md p-1.5 text-[var(--rail-muted)] transition-colors hover:bg-[var(--rail-surface)] hover:text-white"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Minimize Medgrid Copilot"
                className="cursor-pointer rounded-md p-1.5 text-[var(--rail-muted)] transition-colors hover:bg-[var(--rail-surface)] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Messages Transcript */}
          <div
            ref={scrollRef}
            className="copilot-scroll flex-1 space-y-3.5 overflow-y-auto bg-[var(--bg-canvas)] p-4 sm:p-5"
          >
            {messages.length === 0 ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-white p-3.5">
                  <p className="text-xs font-semibold text-[var(--ink-primary)]">
                    Ask Medgrid Copilot anything about the store
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                    Check live FEFO batches, expiry &amp; reorder alerts, GST invoice splits, or quick pharmacology &amp; counseling notes.
                  </p>
                </div>

                <div>
                  <p className="mb-2 text-xs font-medium text-[var(--ink-secondary)]">
                    Quick questions
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    {quickPrompts.map((qp) => (
                      <button
                        key={qp.label}
                        type="button"
                        onClick={() => sendMessage(qp.prompt)}
                        className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-white px-3.5 py-2.5 text-left transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--accent-soft)]/40"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[var(--ink-primary)]">
                            {qp.label}
                          </p>
                          <p className="truncate text-xs text-[var(--ink-secondary)]">
                            {qp.prompt}
                          </p>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                if (msg.role === "user") {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[var(--rail-bg)] px-4 py-2.5 text-[14px] text-white">
                        {msg.text}
                      </div>
                    </div>
                  );
                }

                const hasThinking = Boolean(msg.thinking && msg.thinking.trim());
                const thinkingOpen = Boolean(expandedThinking[msg.id]);

                return (
                  <div key={msg.id} className="flex justify-start">
                    <div className="w-full max-w-[96%] space-y-2.5 rounded-2xl rounded-bl-sm border border-[var(--border-subtle)] bg-white px-4 py-3.5 shadow-sm">
                      {msg.statusLabel ? (
                        <div className="flex items-center gap-2 text-xs font-medium text-[var(--accent-primary)]">
                          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                          <span>{msg.statusLabel}</span>
                        </div>
                      ) : null}

                      {hasThinking ? (
                        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedThinking((prev) => ({
                                ...prev,
                                [msg.id]: !prev[msg.id],
                              }))
                            }
                            className="flex w-full cursor-pointer items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                          >
                            {thinkingOpen ? (
                              <ChevronDown className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5" />
                            )}
                            <span>{msg.statusLabel ? "Thinking live..." : "Reasoning trace"}</span>
                          </button>
                          {thinkingOpen ? (
                            <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-[var(--ink-secondary)]">
                              {msg.thinking}
                            </p>
                          ) : null}
                        </div>
                      ) : null}

                      {msg.error ? (
                        <div className="space-y-1.5 text-xs text-red-800">
                          <p className="font-medium">{msg.error}</p>
                          {msg.keyMissing ? (
                            <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-[var(--ink-primary)]">
                              Assistant is not configured yet. Please contact your administrator to enable it.
                            </div>
                          ) : null}
                        </div>
                      ) : msg.text ? (
                        <>
                          <FormattedReply text={msg.text} />
                          {!msg.statusLabel ? (
                            <div className="flex justify-end border-t border-[var(--border-subtle)] pt-2">
                              <button
                                type="button"
                                aria-label={copiedId === msg.id ? "Reply copied" : "Copy reply"}
                                onClick={() => {
                                  navigator.clipboard?.writeText(msg.text).catch(() => {});
                                  setCopiedId(msg.id);
                                  if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
                                  copyTimerRef.current = setTimeout(
                                    () => setCopiedId((cur) => (cur === msg.id ? null : cur)),
                                    1600
                                  );
                                }}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-muted)] hover:text-[var(--ink-primary)]"
                              >
                                {copiedId === msg.id ? (
                                  <>
                                    <Check className="h-3 w-3 text-emerald-600" />
                                    Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3 w-3" />
                                    Copy reply
                                  </>
                                )}
                              </button>
                            </div>
                          ) : null}
                        </>
                      ) : !msg.statusLabel ? (
                        <p className="text-xs text-[var(--ink-muted)]">Waiting for response...</p>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Toggleable Quick Prompts Bar when chat is active */}
          {messages.length > 0 && showQuickChips ? (
            <div className="flex gap-1.5 overflow-x-auto border-t border-[var(--border-subtle)] bg-white px-3 py-2">
              {quickPrompts.map((qp) => (
                <button
                  key={qp.label}
                  type="button"
                  disabled={streaming}
                  onClick={() => sendMessage(qp.prompt)}
                  className="shrink-0 cursor-pointer rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-medium text-[var(--ink-primary)] hover:border-[var(--accent-primary)] hover:bg-[var(--accent-soft)] disabled:opacity-50"
                >
                  {qp.label}
                </button>
              ))}
            </div>
          ) : null}

          {/* Input Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex items-center gap-2 border-t border-[var(--border-subtle)] bg-white p-3"
          >
            {messages.length > 0 ? (
              <button
                type="button"
                aria-label="Toggle quick prompts"
                aria-pressed={showQuickChips}
                onClick={() => setShowQuickChips((p) => !p)}
                title="Quick prompts"
                className={`cursor-pointer rounded-lg border p-2 transition-colors ${
                  showQuickChips
                    ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-primary)]"
                    : "border-[var(--border-subtle)] text-[var(--ink-secondary)] hover:bg-[var(--bg-muted)]"
                }`}
              >
                <Sparkles className="h-4 w-4" />
              </button>
            ) : null}

            <input
              ref={inputRef}
              type="text"
              aria-label="Ask Medgrid Copilot"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={streaming}
              placeholder="Ask about stock, bills, or medicines..."
              className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus-visible:border-[var(--accent-primary)] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]/25 focus-visible:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={streaming || !input.trim()}
              aria-label="Send message"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-[var(--accent-primary)] text-white transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {streaming ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </button>
          </form>
        </section>
      ) : null}

      {/* Floating Launcher Button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? "Close Medgrid Copilot" : "Open Medgrid Copilot"}
        title="Medgrid Copilot (Alt + /)"
        className="flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-[var(--rail-bg)] text-white shadow-lg ring-1 ring-white/15 transition-colors duration-150 hover:bg-[var(--accent-primary)]"
      >
        {open ? (
          <X className="h-6 w-6" />
        ) : (
          <MessageSquare className="h-6 w-6" />
        )}
      </button>
    </div>
  );
}
