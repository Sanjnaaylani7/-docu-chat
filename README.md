# DocuChat — Chat with your PDFs (RAG)

A generic, production-ready **Retrieval-Augmented Generation** chatbot. Upload any PDF(s) and ask anything — answers are **strictly grounded in your documents**, cite the exact pages, and the assistant explicitly says when something isn't in the document instead of making it up.

Built by **Sanjna Aylani**.

## Features

- **Upload any PDF** (one or many) — works for policies, contracts, papers, manuals, anything with selectable text.
- **Ask anything** — natural-language Q&A with streaming answers.
- **No hallucination** — retrieval with a similarity threshold, `temperature: 0`, a strict context-only system prompt, and inline `[n]` citations mapped to source passages.
- **Citations & sources** — every answer shows which document + page it came from, with a match score.
- **Privacy-friendly & serverless** — document vectors live in your browser; only the few most relevant snippets are sent per question. No database to manage.
- **Modern UI** — responsive, dark, glassmorphism design.

## Architecture

```
Upload PDF ─▶ /api/ingest   extract text (unpdf) → chunk → embed (OpenAI)
                                   │
                                   ▼
                        vectors stored in the browser
                                   │
Ask question ─▶ /api/embed   embed the query
                                   │
                                   ▼
                cosine similarity in the browser → top-k passages
                                   │
                                   ▼
              /api/chat   GPT-4o (temp 0), context-only prompt → streamed answer + citations
```

| Layer | Tech |
| --- | --- |
| Framework | Next.js 14 (App Router), TypeScript |
| UI | Tailwind CSS, lucide-react, react-markdown |
| PDF parsing | `unpdf` (serverless-friendly) |
| Embeddings | OpenAI `text-embedding-3-small` |
| Generation | OpenAI `gpt-4o` (streaming) |
| Vector search | In-browser cosine similarity (stateless backend) |
| Hosting | Vercel |

## Local development

```bash
npm install
cp .env.example .env.local   # then add your OPENAI_API_KEY
npm run dev
```

Open http://localhost:3000.

### Environment variables

| Name | Required | Default |
| --- | --- | --- |
| `OPENAI_API_KEY` | ✅ | — |
| `OPENAI_CHAT_MODEL` | optional | `gpt-4o` |
| `OPENAI_EMBEDDING_MODEL` | optional | `text-embedding-3-small` |

## Deploy to Vercel

1. Push this folder to a Git repo (GitHub/GitLab/Bitbucket).
2. In [vercel.com](https://vercel.com) → **Add New… → Project** → import the repo.
3. Add the **`OPENAI_API_KEY`** environment variable.
4. Deploy. Vercel auto-detects Next.js — no extra config needed.

Or from the CLI:

```bash
npm i -g vercel
vercel            # preview
vercel --prod     # production
```

## Notes

- Scanned/image-only PDFs (no embedded text) aren't supported without OCR; the app will tell you when no text could be extracted.
- For multi-user persistence across devices, swap the in-browser store for a hosted vector DB (e.g. Upstash Vector or Pinecone) in `app/api`.

---

The previous Python/Streamlit prototype lives in `python-legacy/` for reference.
