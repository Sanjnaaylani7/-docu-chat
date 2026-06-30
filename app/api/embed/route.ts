import { NextRequest, NextResponse } from "next/server";
import { embedQuery } from "@/lib/openai";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const { text } = await req.json();
    if (!text || typeof text !== "string") {
      return NextResponse.json({ error: "Missing 'text'." }, { status: 400 });
    }
    const embedding = await embedQuery(text);
    return NextResponse.json({ embedding });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to embed query.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
