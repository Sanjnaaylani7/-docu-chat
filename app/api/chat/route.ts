import { NextRequest } from "next/server";
import { getOpenAI, CHAT_MODEL } from "@/lib/openai";
import { SYSTEM_PROMPT, buildContextBlock, buildUserMessage } from "@/lib/prompt";
import type { ScoredChunk } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const question: string = body.question;
    const context: ScoredChunk[] = Array.isArray(body.context) ? body.context : [];
    const history: ChatMessage[] = Array.isArray(body.history) ? body.history : [];

    if (!question || typeof question !== "string") {
      return new Response(JSON.stringify({ error: "Missing 'question'." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const contextBlock = buildContextBlock(context);
    const openai = getOpenAI();

    const messages = [
      { role: "system" as const, content: SYSTEM_PROMPT },
      ...history.slice(-6).map((m) => ({ role: m.role, content: m.content })),
      { role: "user" as const, content: buildUserMessage(question, contextBlock) },
    ];

    const completion = await openai.chat.completions.create({
      model: CHAT_MODEL,
      temperature: 0,
      stream: true,
      messages,
    });

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const part of completion) {
            const token = part.choices[0]?.delta?.content;
            if (token) controller.enqueue(encoder.encode(token));
          }
        } catch (e) {
          const msg = e instanceof Error ? e.message : "stream error";
          controller.enqueue(encoder.encode(`\n\n[error: ${msg}]`));
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Chat failed.";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
