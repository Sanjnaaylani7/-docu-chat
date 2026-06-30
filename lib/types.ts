export interface Chunk {
  id: string;
  text: string;
  page: number;
  source: string;
  embedding: number[];
}

export interface ScoredChunk {
  text: string;
  page: number;
  source: string;
  score: number;
}

export interface IngestResponse {
  source: string;
  pages: number;
  chunks: Chunk[];
}

export interface ChatSource {
  index: number;
  page: number;
  source: string;
  score: number;
  text: string;
}
