import type { Chunk, ScoredChunk } from "./types";

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Rank chunks against a query embedding and return the top matches.
 * Chunks below `minScore` are dropped so the model is never fed weak context.
 */
export function topK(
  queryEmbedding: number[],
  chunks: Chunk[],
  k = 6,
  minScore = 0.18
): ScoredChunk[] {
  return chunks
    .map((c) => ({
      text: c.text,
      page: c.page,
      source: c.source,
      score: cosineSimilarity(queryEmbedding, c.embedding),
    }))
    .filter((c) => c.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}
