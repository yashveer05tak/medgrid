import { GoogleGenAI, type Content, type FunctionCall, type Part } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { requireAuth } from "@/lib/auth";
import { assistantChatSchema } from "@/lib/validators";
import { ASSISTANT_TOOL_DECLARATIONS, executeAssistantTool } from "@/services/assistant-tools";

const TOOL_STATUS_LABELS: Record<string, string> = {
  search_medicines: "Checking live medicine catalog & FEFO batches...",
  get_store_alerts: "Scanning expired, near-expiry & reorder alerts...",
  lookup_invoices: "Searching GST sales invoices...",
  get_store_summary: "Reading store operational summary...",
};

const ASSISTANT_MODEL = "gemini-3.5-flash-lite";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function sseFrame(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

function isMissingOrPlaceholderKey(raw?: string): boolean {
  const k = raw?.trim() ?? "";
  if (!k || k.length < 16) return true;
  if (/your[-_ ]?key|placeholder|replace[-_ ]?with|^aiza\.{3}$|<[^>]+>/i.test(k)) {
    return true;
  }
  return false;
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth("staff");
  if (auth.error) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body" }, { status: 400 });
  }

  const parsed = assistantChatSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid message payload" },
      { status: 400 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (isMissingOrPlaceholderKey(apiKey)) {
    return NextResponse.json(
      {
        code: "API_KEY_MISSING",
        error:
          "Medgrid Copilot is not configured yet. Please ask an administrator to set GEMINI_API_KEY.",
      },
      { status: 503 }
    );
  }

  const { user } = auth;
  const ai = new GoogleGenAI({ apiKey });

  const systemInstruction = [
    `You are Medgrid Copilot, the built-in clinical pharmacy and ERP billing assistant for Medgrid.`,
    `Current signed-in user: ${user.name} (role: ${user.role}).`,
    `Rules:`,
    `1. Whenever the user asks about store stock, batch numbers, expiry dates, alerts, invoices, or today's numbers, call your tools first and report only facts returned by those tools.`,
    `2. Follow Indian retail pharmacy conventions: prices in INR, GST split evenly into CGST + SGST, and First-Expired-First-Out (FEFO) batch priority.`,
    `3. Respect RBAC: for staff users, never fabricate store-wide revenue/purchase totals or purchase cost prices if tools return null/omitted values.`,
    `4. For medical/pharmacology guidance (indications, dosage forms, drug interactions, counseling), give clear structured notes and remind the user to confirm clinical decisions with a licensed pharmacist or physician.`,
    `5. Keep replies concise, scannable, and formatted with clean markdown lists or short tables where useful.`,
  ].join("\n");

  const contents: Content[] = parsed.data.messages.map((m) => ({
    role: m.role,
    parts: [{ text: m.text }],
  }));

  const encoder = new TextEncoder();

  let streamClosed = false;
  const stream = new ReadableStream({
    cancel() {
      streamClosed = true;
    },
    async start(controller) {
      const send = (event: string, data: unknown) => {
        if (streamClosed || req.signal.aborted) return;
        try {
          controller.enqueue(encoder.encode(sseFrame(event, data)));
        } catch {
          streamClosed = true;
        }
      };

      try {
        send("status", { text: "Analyzing your request..." });

        const maxRounds = 4;
        let finishedNormally = false;

        for (let round = 0; round < maxRounds; round++) {
          const responseStream = await ai.models.generateContentStream({
            model: ASSISTANT_MODEL,
            contents,
            config: {
              abortSignal: req.signal,
              systemInstruction,
              tools: [{ functionDeclarations: ASSISTANT_TOOL_DECLARATIONS }],
              thinkingConfig: {
                includeThoughts: true,
                thinkingBudget: 1024,
              },
            },
          });

          const modelParts: Part[] = [];
          const functionCalls: FunctionCall[] = [];

          for await (const chunk of responseStream) {
            const parts = chunk.candidates?.[0]?.content?.parts ?? [];
            for (const part of parts) {
              modelParts.push(part);
              if (part.thought && part.text) {
                send("thinking", { text: part.text });
              } else if (part.functionCall) {
                functionCalls.push(part.functionCall);
              } else if (part.text) {
                send("delta", { text: part.text });
              }
            }
          }

          if (functionCalls.length === 0) {
            finishedNormally = true;
            break;
          }

          contents.push({ role: "model", parts: modelParts });

          const toolResponseParts: Part[] = [];
          for (const fc of functionCalls) {
            const toolName = fc.name ?? "unknown";
            send("status", {
              text: TOOL_STATUS_LABELS[toolName] ?? `Running ${toolName}...`,
              tool: toolName,
            });

            const result = await executeAssistantTool(
              db,
              user,
              toolName,
              (fc.args ?? {}) as Record<string, unknown>
            );

            toolResponseParts.push({
              functionResponse: {
                ...(fc.id ? { id: fc.id } : {}),
                name: toolName,
                response: result,
              },
            });
          }

          contents.push({ role: "user", parts: toolResponseParts });
          send("status", { text: "Synthesizing answer..." });
        }

        if (!finishedNormally) {
          const finalStream = await ai.models.generateContentStream({
            model: ASSISTANT_MODEL,
            contents,
            config: {
              abortSignal: req.signal,
              systemInstruction,
              thinkingConfig: {
                includeThoughts: true,
                thinkingBudget: 512,
              },
            },
          });
          let emittedFinalText = false;
          for await (const chunk of finalStream) {
            const parts = chunk.candidates?.[0]?.content?.parts ?? [];
            for (const part of parts) {
              if (part.thought && part.text) {
                send("thinking", { text: part.text });
              } else if (part.text) {
                emittedFinalText = true;
                send("delta", { text: part.text });
              }
            }
          }
          if (!emittedFinalText) {
            send("error", { error: "Could not finish synthesizing tool results." });
            return;
          }
        }

        send("done", { ok: true });
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
        console.error("Medgrid Copilot stream error:", err);
        send("error", { error: "Medgrid Copilot could not complete the response. Please try again." });
      } finally {
        streamClosed = true;
        try {
          controller.close();
        } catch {
          // Stream may already be closed on disconnect
        }
      }
    },
  });

  return new NextResponse(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
      Connection: "keep-alive",
    },
  });
}
