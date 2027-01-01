import { describe, expect, it, vi, beforeEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";

const mockRequireAuth = vi.fn();
const mockGenerateContentStream = vi.fn();
const mockExecuteAssistantTool = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireAuth: (...args: unknown[]) => mockRequireAuth(...args),
}));

vi.mock("@/services/assistant-tools", () => ({
  ASSISTANT_TOOL_DECLARATIONS: [{ name: "get_store_summary" }],
  executeAssistantTool: (...args: unknown[]) => mockExecuteAssistantTool(...args),
}));

vi.mock("@google/genai", async () => {
  const actual = await vi.importActual<typeof import("@google/genai")>("@google/genai");
  class MockGoogleGenAI {
    models = {
      generateContentStream: (...args: unknown[]) => mockGenerateContentStream(...args),
    };
  }
  return {
    ...actual,
    GoogleGenAI: MockGoogleGenAI,
  };
});

import { POST } from "@/app/api/assistant/chat/route";

async function readSse(res: Response): Promise<Array<{ event: string; data: Record<string, unknown> }>> {
  const text = await res.text();
  return text
    .split("\n\n")
    .filter((block) => block.trim().length > 0)
    .map((block) => {
      let event = "message";
      let dataStr = "";
      for (const line of block.split("\n")) {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) dataStr += line.slice(5).trim();
      }
      return { event, data: JSON.parse(dataStr) as Record<string, unknown> };
    });
}

describe("POST /api/assistant/chat", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.GEMINI_API_KEY;
  });

  it("returns 401 when unauthenticated", async () => {
    mockRequireAuth.mockResolvedValue({
      error: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    });

    const req = new NextRequest("http://localhost:3000/api/assistant/chat", {
      method: "POST",
      body: JSON.stringify({ messages: [{ role: "user", text: "Hi" }] }),
    });

    expect((await POST(req)).status).toBe(401);
  });

  it("enforces staff/admin RBAC and returns 403 for customers", async () => {
    mockRequireAuth.mockImplementation(async (role?: string) => {
      if (role === "staff") {
        return { error: NextResponse.json({ error: "Staff permission required" }, { status: 403 }) };
      }
      return { user: { id: "c1", name: "Customer", email: "c@medgrid.in", role: "customer" } };
    });

    const req = new NextRequest("http://localhost:3000/api/assistant/chat", {
      method: "POST",
      body: JSON.stringify({ messages: [{ role: "user", text: "Show alerts" }] }),
    });

    expect((await POST(req)).status).toBe(403);
    expect(mockRequireAuth).toHaveBeenCalledWith("staff");
  });

  it("returns 400 when payload has empty messages, >30 messages, >2000 char user msg, or bad JSON", async () => {
    mockRequireAuth.mockResolvedValue({
      user: { id: "u1", name: "Admin", email: "a@medgrid.in", role: "admin" },
    });
    process.env.GEMINI_API_KEY = "AIzaSyRealLookingTestKey1234567890";

    const emptyReq = new NextRequest("http://localhost:3000/api/assistant/chat", {
      method: "POST",
      body: JSON.stringify({ messages: [] }),
    });
    expect((await POST(emptyReq)).status).toBe(400);

    const tooManyReq = new NextRequest("http://localhost:3000/api/assistant/chat", {
      method: "POST",
      body: JSON.stringify({
        messages: Array.from({ length: 31 }, (_, i) => ({
          role: i % 2 === 0 ? "user" : "model",
          text: "ping",
        })),
      }),
    });
    expect((await POST(tooManyReq)).status).toBe(400);

    const oversizedUserReq = new NextRequest("http://localhost:3000/api/assistant/chat", {
      method: "POST",
      body: JSON.stringify({ messages: [{ role: "user", text: "a".repeat(2001) }] }),
    });
    expect((await POST(oversizedUserReq)).status).toBe(400);

    const badJsonReq = new NextRequest("http://localhost:3000/api/assistant/chat", {
      method: "POST",
      body: "{bad-json",
    });
    expect((await POST(badJsonReq)).status).toBe(400);
  });

  it("returns 503 with setup instructions for missing or placeholder GEMINI_API_KEY", async () => {
    mockRequireAuth.mockResolvedValue({
      user: { id: "u1", name: "Admin", email: "a@medgrid.in", role: "admin" },
    });

    for (const candidate of ["   ", "your-key", "your-key-here", "AIza...", "replace-with-api-key"]) {
      process.env.GEMINI_API_KEY = candidate;
      const req = new NextRequest("http://localhost:3000/api/assistant/chat", {
        method: "POST",
        body: JSON.stringify({ messages: [{ role: "user", text: "Check stock" }] }),
      });
      const res = await POST(req);
      expect(res.status).toBe(503);
      const body = await res.json();
      expect(body.code).toBe("API_KEY_MISSING");
    }
  });

  it("allows multi-turn history with >2000 char prior model response and streams thinking, delta, done", async () => {
    mockRequireAuth.mockResolvedValue({
      user: { id: "u1", name: "Admin", email: "a@medgrid.in", role: "admin" },
    });
    process.env.GEMINI_API_KEY = "AIzaSyRealLookingTestKey1234567890";

    mockGenerateContentStream.mockImplementation(async () => {
      async function* gen() {
        yield {
          candidates: [
            {
              content: {
                parts: [
                  { thought: true, text: "Checking rules..." },
                  { text: "Dolo 650 is in stock." },
                ],
              },
            },
          ],
        };
      }
      return gen();
    });

    const req = new NextRequest("http://localhost:3000/api/assistant/chat", {
      method: "POST",
      body: JSON.stringify({
        messages: [
          { role: "user", text: "Full report" },
          { role: "model", text: "x".repeat(3200) },
          { role: "user", text: "Summarize Dolo 650" },
        ],
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const events = await readSse(res);
    expect(events.some((e) => e.event === "thinking" && e.data.text === "Checking rules...")).toBe(true);
    expect(events.some((e) => e.event === "delta" && e.data.text === "Dolo 650 is in stock.")).toBe(true);
    expect(events.at(-1)?.event).toBe("done");
  });

  it("performs final synthesis without tools if 4 tool-call rounds exhaust", async () => {
    mockRequireAuth.mockResolvedValue({
      user: { id: "u1", name: "Admin", email: "a@medgrid.in", role: "admin" },
    });
    process.env.GEMINI_API_KEY = "AIzaSyRealLookingTestKey1234567890";
    mockExecuteAssistantTool.mockResolvedValue({ todayInvoiceCount: 3 });

    let callNum = 0;
    mockGenerateContentStream.mockImplementation(async (params: { config?: { tools?: unknown } }) => {
      callNum++;
      const currentCall = callNum;
      async function* gen() {
        if (currentCall <= 4) {
          yield {
            candidates: [
              {
                content: {
                  parts: [{ functionCall: { name: "get_store_summary", args: {} } }],
                },
              },
            ],
          };
        } else {
          expect(params.config?.tools).toBeUndefined();
          yield {
            candidates: [
              {
                content: {
                  parts: [{ text: "Synthesized 3 invoices today." }],
                },
              },
            ],
          };
        }
      }
      return gen();
    });

    const req = new NextRequest("http://localhost:3000/api/assistant/chat", {
      method: "POST",
      body: JSON.stringify({ messages: [{ role: "user", text: "Summary" }] }),
    });

    const res = await POST(req);
    const events = await readSse(res);
    expect(mockGenerateContentStream).toHaveBeenCalledTimes(5);
    expect(events.some((e) => e.event === "delta" && e.data.text === "Synthesized 3 invoices today.")).toBe(true);
    expect(events.at(-1)?.event).toBe("done");
  });

  it("emits structured event: error when streaming fails mid-response", async () => {
    mockRequireAuth.mockResolvedValue({
      user: { id: "u1", name: "Admin", email: "a@medgrid.in", role: "admin" },
    });
    process.env.GEMINI_API_KEY = "AIzaSyRealLookingTestKey1234567890";

    mockGenerateContentStream.mockRejectedValue(new Error("ENOTFOUND generativelanguage.googleapis.com"));

    const req = new NextRequest("http://localhost:3000/api/assistant/chat", {
      method: "POST",
      body: JSON.stringify({ messages: [{ role: "user", text: "Hi" }] }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const events = await readSse(res);
    expect(
      events.some(
        (e) =>
          e.event === "error" &&
          String(e.data.error).includes("Medgrid Copilot could not complete the response")
      )
    ).toBe(true);
  });
});
