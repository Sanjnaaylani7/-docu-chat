import { NextRequest, NextResponse } from "next/server";
import { extractText, getDocumentProxy } from "unpdf";
import { chunkText } from "@/lib/chunk";
import { embedTexts } from "@/lib/openai";
import type { Chunk } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BYTES = 15 * 1024 * 1024; // 15 MB

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const files = form.getAll("files").filter((f): f is File => f instanceof File);

    if (files.length === 0) {
      return NextResponse.json({ error: "No PDF files provided." }, { status: 400 });
    }

    const allChunks: Chunk[] = [];
    let totalPages = 0;
    const processed: { source: string; pages: number; chunks: number }[] = [];

    for (const file of files) {
      if (file.size > MAX_BYTES) {
        return NextResponse.json(
          { error: `"${file.name}" is larger than 15 MB.` },
          { status: 413 }
        );
      }
      if (!file.name.toLowerCase().endsWith(".pdf")) {
        return NextResponse.json(
          { error: `"${file.name}" is not a PDF.` },
          { status: 415 }
        );
      }

      const buffer = new Uint8Array(await file.arrayBuffer());
      const pdf = await getDocumentProxy(buffer);
      const { text, totalPages: pages } = await extractText(pdf, {
        mergePages: false,
      });

      const pageTexts = Array.isArray(text) ? text : [String(text)];
      totalPages += pages;

      const fileChunks: { text: string; page: number }[] = [];
      pageTexts.forEach((pageText, pageIdx) => {
        for (const c of chunkText(pageText || "")) {
          fileChunks.push({ text: c, page: pageIdx + 1 });
        }
      });

      if (fileChunks.length === 0) {
        return NextResponse.json(
          {
            error: `Couldn't extract any text from "${file.name}". It may be a scanned image PDF (no embedded text).`,
          },
          { status: 422 }
        );
      }

      const embeddings = await embedTexts(fileChunks.map((c) => c.text));
      fileChunks.forEach((c, i) => {
        allChunks.push({
          id: `${file.name}-${c.page}-${i}`,
          text: c.text,
          page: c.page,
          source: file.name,
          embedding: embeddings[i],
        });
      });

      processed.push({ source: file.name, pages, chunks: fileChunks.length });
    }

    return NextResponse.json({
      chunks: allChunks,
      totalPages,
      processed,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to process document.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
