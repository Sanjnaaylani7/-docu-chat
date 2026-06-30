import type { ScoredChunk } from "./types";

/**
 * Strict, grounded system prompt. The model is instructed to answer ONLY from the
 * supplied context and to explicitly decline when the answer is not present —
 * this is the core anti-hallucination guardrail.
 */
export const SYSTEM_PROMPT = `You are a precise, trustworthy document assistant.

RULES (follow strictly):
1. Answer ONLY using the information in the provided CONTEXT below. Treat it as your single source of truth.
2. If the answer is not contained in the context, reply exactly: "I couldn't find that in the uploaded document(s)." Do not guess, infer beyond the text, or use outside knowledge.
3. Cite the supporting context after each claim using bracketed numbers like [1], [2] that map to the numbered context blocks. Combine like [1][3] when needed.
4. Be concise, clear, and professional. Use short paragraphs or bullet points. Never invent page numbers, figures, names, or quotes.
5. If the question is ambiguous, answer the most likely intent based strictly on the context, and note the assumption.
6. Reply in the same language as the user's question.`;

export function buildContextBlock(chunks: ScoredChunk[]): string {
  if (chunks.length === 0) {
    return "CONTEXT:\n(no relevant passages were found in the uploaded documents)";
  }
  const blocks = chunks
    .map(
      (c, i) =>
        `[${i + 1}] (source: ${c.source}, page ${c.page})\n${c.text.trim()}`
    )
    .join("\n\n---\n\n");
  return `CONTEXT:\n${blocks}`;
}

export function buildUserMessage(question: string, contextBlock: string): string {
  return `${contextBlock}\n\nQUESTION: ${question}\n\nAnswer using only the context above, with [n] citations.`;
}
