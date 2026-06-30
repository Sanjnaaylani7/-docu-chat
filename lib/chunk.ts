/**
 * Recursive, overlap-aware text chunker.
 * Splits on the most semantically meaningful boundary that fits, falling back to
 * paragraphs -> lines -> sentences -> words, with a sliding overlap so context is
 * not lost across chunk boundaries (improves retrieval recall and grounding).
 */
const CHUNK_SIZE = 1100; // characters
const CHUNK_OVERLAP = 200;

function splitBySeparators(text: string): string[] {
  // Try progressively finer separators.
  const separators = ["\n\n", "\n", ". ", "? ", "! ", "; ", ", ", " "];
  for (const sep of separators) {
    if (text.includes(sep)) {
      return text.split(sep).map((p, i, arr) => (i < arr.length - 1 ? p + sep : p));
    }
  }
  return [text];
}

export function chunkText(text: string): string[] {
  const clean = text.replace(/\u0000/g, "").replace(/[ \t]+\n/g, "\n").trim();
  if (!clean) return [];

  const pieces = splitBySeparators(clean);
  const chunks: string[] = [];
  let current = "";

  const flush = () => {
    const trimmed = current.trim();
    if (trimmed) chunks.push(trimmed);
  };

  for (const piece of pieces) {
    if ((current + piece).length <= CHUNK_SIZE) {
      current += piece;
      continue;
    }
    flush();
    // Start the next chunk with an overlap tail from the previous one.
    const tail = current.slice(Math.max(0, current.length - CHUNK_OVERLAP));
    current = tail + piece;

    // A single piece may itself exceed the chunk size — hard-split it.
    while (current.length > CHUNK_SIZE) {
      chunks.push(current.slice(0, CHUNK_SIZE).trim());
      current = current.slice(CHUNK_SIZE - CHUNK_OVERLAP);
    }
  }
  flush();

  return chunks.filter((c) => c.length > 20);
}
