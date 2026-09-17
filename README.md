# AI PDF Chatbot Modern

A modern AI-powered PDF question-answering application that allows users to upload PDF documents and have grounded conversations with them.

The application uses **Next.js** for the frontend, **Fastify + TypeScript** for the backend, **LangGraph** for the RAG workflow, **Gemini** for embeddings and answer generation, and **Supabase + pgvector** for vector storage and semantic retrieval.

The chatbot is designed to answer questions using the uploaded document context and avoid using outside knowledge when the document does not contain the requested information.

---

## ✨ Features

- 📄 Upload PDF documents
- 🔍 Extract text from PDFs
- ✂️ Split documents into searchable chunks
- 🧠 Generate Gemini embeddings
- 🗄️ Store embeddings in Supabase using pgvector
- 🔎 Semantic vector search
- 🤖 Retrieval-Augmented Generation (RAG)
- 🧩 LangGraph-based RAG workflow
- 💬 Ask natural-language questions about PDFs
- 📚 Support multiple PDF conversations
- 🔒 Isolate documents using conversation/thread IDs
- 📌 Display source filenames and page numbers
- 🚫 Prevent answers based on outside knowledge
- 🔄 Support follow-up questions
- ⚖️ Handle comparison questions using information from multiple document sections
- 💾 Persist conversations in the browser
- 🎨 Modern dark-themed chat interface
- ⏳ Loading states and automatic scrolling
- 📝 Markdown-rendered AI responses
- 🛡️ Environment variables for API credentials
- ✅ TypeScript type checking
- 🏗️ Production frontend build support

---

# 🧠 How It Works

The application follows a Retrieval-Augmented Generation architecture.

```text
                    ┌──────────────────────┐
                    │      Next.js UI      │
                    │      Port 3000       │
                    └──────────┬───────────┘
                               │
                               │ HTTP
                               ▼
                    ┌──────────────────────┐
                    │    Fastify Backend   │
                    │      Port 2024       │
                    └──────────┬───────────┘
                               │
                    ┌──────────┴───────────┐
                    │                      │
                    ▼                      ▼
             ┌─────────────┐       ┌──────────────┐
             │ PDF Parsing │       │  LangGraph   │
             └──────┬──────┘       └──────┬───────┘
                    │                     │
                    ▼                     │
             ┌─────────────┐              │
             │ Text Chunking│             │
             └──────┬──────┘              │
                    │                     │
                    ▼                     │
             ┌─────────────┐              │
             │   Gemini    │              │
             │  Embeddings │              │
             └──────┬──────┘              │
                    │                     │
                    ▼                     │
             ┌─────────────┐              │
             │  Supabase   │◄─────────────┘
             │  pgvector   │
             └─────────────┘
```

---

# 🔄 RAG Pipeline

The chatbot processes documents through several stages.

## 1. PDF Upload

The user uploads a PDF through the Next.js interface.

The frontend sends the PDF to the backend:

```text
POST /api/upload
```

The Fastify backend receives the file and starts the ingestion process.

## 2. PDF Text Extraction

The backend uses `pdf-parse` to extract text from the uploaded PDF.

Page information is preserved during extraction.

```text
Page 1 → extracted text
Page 2 → extracted text
Page 3 → extracted text
...
```

Keeping page information allows the application to display source references in the final answer.

## 3. Text Chunking

The extracted text is divided into smaller chunks using LangChain's text-splitting utilities.

Each chunk retains useful metadata such as:

```text
filename
page
threadId
```

## 4. Generate Embeddings

Each document chunk is converted into a vector embedding using:

```text
gemini-embedding-001
```

The project uses:

```text
1536 dimensions
```

to match the Supabase `vector(1536)` database column.

## 5. Store in Supabase

The generated embeddings, document chunks, and metadata are stored in Supabase using PostgreSQL and pgvector.

The database stores:

```text
id
content
metadata
embedding
```

Metadata contains information such as:

```text
filename
page
threadId
```

## 6. User Question

When a user asks a question, the question is converted into an embedding using Gemini.

The backend then performs semantic similarity search against the stored document chunks.

## 7. Retrieve Relevant Context

The application retrieves the document sections that are most relevant to the user's question.

For example:

```text
Question:
"What is a reflex action?"

Retrieved:

Page 3 → information about reflex actions
Page 5 → related information
```

## 8. LangGraph Answer Generation

The retrieved context is passed into the LangGraph RAG workflow.

The answer-generation prompt instructs the model to:

- Use only the supplied document context
- Avoid outside knowledge
- Avoid inventing unsupported facts
- Combine information from multiple passages when appropriate
- Answer comparison questions using relevant document evidence
- State when the document does not contain enough information
- Mention page numbers when useful

## 9. Grounded Response

The final answer is returned to the frontend together with source information.

---

# 🛡️ Document Grounding

One of the main goals of this project is to prevent the chatbot from answering questions using unrelated external knowledge.

For example, if the uploaded PDF is about the solar system and the user asks:

```text
What is the capital of France?
```

the chatbot responds with a document-grounded message such as:

```text
The provided document does not contain information
about the capital of France.
```

The chatbot is designed as a **document question-answering assistant**, rather than an unrestricted general-purpose chatbot.

---

# 📚 Multiple Documents and Conversation Isolation

Each uploaded document is associated with a conversation/thread ID.

The thread ID is stored in document metadata.

Example:

```json
{
  "filename": "sample.pdf",
  "page": 3,
  "threadId": "unique-thread-id"
}
```

When performing vector search, the backend filters results using the active thread ID.

This prevents chunks from one conversation from being retrieved for another conversation.

```text
Conversation A
    └── biology.pdf

Conversation B
    └── solar-system.pdf
```

---

# ⚖️ Comparison Questions

The retrieval system includes additional handling for comparison-style questions.

Examples:

```text
What is the difference between X and Y?

Compare X and Y.

X vs Y.

Contrast X and Y.
```

For these questions, the retriever can search the individual concepts separately and merge the retrieved results.

This is useful when a PDF contains information about both concepts in different sections instead of providing the comparison in one sentence.

---

# 🧰 Tech Stack

## Frontend

- Next.js 16
- React 19
- TypeScript
- Tailwind CSS
- React Markdown
- remark-gfm

## Backend

- Node.js
- TypeScript
- Fastify
- @fastify/cors
- @fastify/multipart
- TSX

## AI

- Google GenAI
- Gemini 3.5 Flash-Lite
- Gemini Embeddings
- LangChain
- LangGraph

## Database

- Supabase
- PostgreSQL
- pgvector

## PDF Processing

- pdf-parse

## Validation

- Zod

---

# 📁 Project Structure

```text
ai-pdf-chatbot-modern/
│
├── app/
│   └── page.tsx
│
├── backend/
│   ├── src/
│   │   ├── config.ts
│   │   ├── embeddings.ts
│   │   ├── gemini.ts
│   │   ├── graph-config.ts
│   │   ├── index.ts
│   │   ├── ingestion.ts
│   │   ├── pdf-ingestion.ts
│   │   ├── rag-graph.ts
│   │   ├── server.ts
│   │   ├── supabase.ts
│   │   ├── text-chunking.ts
│   │   └── vector-store.ts
│   │
│   ├── .env
│   ├── .env.example
│   ├── .gitignore
│   ├── package.json
│   ├── package-lock.json
│   └── tsconfig.json
│
├── public/
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
```

---

# 📦 Requirements

Before running the project, install:

- Node.js 24+
- npm
- A Supabase project
- A Google Gemini API key

Check your versions:

```bash
node -v
npm -v
```

---

# 🔑 Environment Variables

The backend requires:

```env
GOOGLE_API_KEY=your_google_api_key
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
```

Create:

```text
backend/.env
```

and add your actual credentials.

Never commit `backend/.env` to Git.

The Supabase service-role key is a sensitive server-side credential and must never be exposed to frontend/browser code.

---

# 🗄️ Supabase Setup

Create a Supabase project and enable the `vector` extension.

Run the following SQL in the Supabase SQL Editor:

```sql
create extension if not exists vector;

create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  content text,
  metadata jsonb,
  embedding vector(1536)
);

create or replace function match_documents (
  query_embedding vector(1536),
  match_count int,
  filter jsonb default '{}'
)
returns table (
  id uuid,
  content text,
  metadata jsonb,
  similarity float
)
language plpgsql
as $$
begin
  return query
  select
    documents.id,
    documents.content,
    documents.metadata,
    1 - (documents.embedding <=> query_embedding) as similarity
  from documents
  where documents.metadata @> filter
  order by documents.embedding <=> query_embedding
  limit match_count;
end;
$$;
```

---

# 🚀 Installation

Navigate to the project directory:

```bash
cd ai-pdf-chatbot-modern
npm install
```

Install backend dependencies:

```bash
cd backend
npm install
```

---

# ▶️ Running the Application

The frontend and backend run separately.

## Backend

```bash
cd ai-pdf-chatbot-modern/backend
npm run dev
```

Backend:

```text
http://127.0.0.1:2024
```

## Frontend

Open another terminal:

```bash
cd ai-pdf-chatbot-modern
npm run dev
```

Frontend:

```text
http://localhost:3000
```

---

# ❤️ Health Check

Open:

```text
http://127.0.0.1:2024/health
```

A successful response:

```json
{
  "status": "ok",
  "service": "ai-pdf-chatbot-backend"
}
```

---

# 💬 Example Usage

1. Open `http://localhost:3000`
2. Click **Upload PDF**
3. Upload a PDF
4. Wait for indexing to finish
5. Ask questions about the document
6. Review the generated answer and source pages

Example:

```text
What is the third planet from the Sun?
```

If the uploaded document does not contain an answer:

```text
What is the capital of France?
```

the assistant should indicate that the document does not contain the requested information.

---

# 🧪 Testing

Run backend type checking:

```bash
cd backend
npm run typecheck
```

A successful check finishes without TypeScript errors.

---

# 🏗️ Production Build

Build the frontend:

```bash
cd ai-pdf-chatbot-modern
npm run build
```

Start the production frontend:

```bash
npm start
```

Start the backend:

```bash
cd backend
npm start
```

---

# 📜 Available Scripts

## Frontend

```bash
npm run dev
```

Starts the Next.js development server.

```bash
npm run build
```

Creates a production build.

```bash
npm start
```

Starts the production Next.js server.

```bash
npm run lint
```

Runs ESLint.

## Backend

```bash
npm run dev
```

Starts the backend using TSX watch mode.

```bash
npm start
```

Starts the backend normally.

```bash
npm run typecheck
```

Runs TypeScript without generating output files.

---

# 🔌 API Endpoints

## Health

```http
GET /health
```

Checks whether the backend is running.

## Upload PDF

```http
POST /api/upload
```

Uploads and indexes a PDF.

## Chat

```http
POST /api/chat
```

Accepts a question and thread ID.

Example:

```json
{
  "question": "What is a reflex action?",
  "threadId": "unique-thread-id"
}
```

The response contains the generated answer and retrieved sources.

---

# 🧩 Backend Modules

### `config.ts`

Loads and validates environment variables.

### `gemini.ts`

Initializes the Google GenAI client and defines the Gemini models.

### `embeddings.ts`

Handles document and query embeddings.

### `pdf-ingestion.ts`

Handles PDF parsing while preserving page-level information.

### `text-chunking.ts`

Splits extracted PDF text into smaller chunks.

### `ingestion.ts`

Coordinates PDF extraction, chunking, embedding, and storage.

### `vector-store.ts`

Handles embeddings, storage, similarity search, metadata filtering, thread isolation, and comparison-question retrieval.

### `rag-graph.ts`

Contains the LangGraph RAG workflow.

### `server.ts`

Creates the Fastify API server and exposes HTTP endpoints.

### `index.ts`

Starts the backend application.

---

# 🎨 Frontend

The frontend provides a modern document-chat experience.

Main UI features include:

- Sidebar conversation list
- New conversation button
- PDF upload button
- Current document indicator
- User messages
- AI messages
- Loading state
- Markdown responses
- Source references
- Page references
- Fixed header
- Fixed input area
- Chat-only scrolling
- Automatic scrolling to newest messages
- Conversation persistence using browser local storage

---

# 💾 Conversation Persistence

Conversation history is stored locally in the browser using `localStorage`.

This allows users to maintain multiple conversations without requiring a separate conversation database.

---

# 🔐 Security Considerations

Sensitive values include:

```text
GOOGLE_API_KEY
SUPABASE_SERVICE_ROLE_KEY
```

Never:

- Put API keys directly into frontend code
- Commit `.env` files
- Share service-role keys publicly
- Expose Supabase service-role credentials to browser code

---

# ⚠️ Current Limitations

- Conversation history is stored in browser `localStorage`
- PDF files are processed by the backend during upload
- The backend must be running for the frontend to communicate with it
- The application currently uses a local backend URL
- No user authentication system is included
- No cloud PDF storage system is included
- No production deployment configuration is included
- Scanned/image-only PDFs may require OCR
- Very large documents may require additional ingestion optimization

---

# 🔮 Possible Future Improvements

- 🔐 User authentication
- ☁️ Cloud PDF storage
- 🗃️ Persistent conversation storage
- 📱 Improved mobile responsiveness
- 🔎 Advanced document search
- 📑 Clickable source references
- 👁️ PDF preview alongside chat
- 📊 Document analytics
- 🧠 Advanced query rewriting
- 🔀 More advanced retrieval strategies
- 🧹 Automatic document cleanup
- ⚡ Streaming AI responses
- 🗂️ Document collections
- 🏷️ Document tagging
- 📥 Drag-and-drop uploads
- 🌐 Cloud deployment
- 🧪 Automated backend/API tests

---

# 🧪 Example Questions

```text
What is the main topic of this document?
```

```text
Explain this concept in simple words.
```

```text
What does the document say about X?
```

```text
What is the difference between X and Y?
```

```text
Compare X and Y based on the document.
```

```text
Which page discusses X?
```

```text
What information does the document provide about X?
```

If the information cannot be found in the document, the assistant should explicitly state that the document does not contain enough information to answer.

---

# 🧱 Architecture Principles

## Separation of Concerns

PDF parsing, chunking, embeddings, retrieval, RAG generation, and API handling are separated into different modules.

## Grounded Generation

The answer-generation step receives retrieved document context instead of relying on unrestricted general knowledge.

## Metadata-Aware Retrieval

Documents contain metadata that allows retrieval to be restricted to the active conversation/thread.

## Type Safety

The backend is written in TypeScript with strict type checking enabled.

## Modern Dependencies

The project uses modern packages and avoids deprecated vector-store integrations where direct Supabase/PostgreSQL access is more appropriate.

## Local-First Development

The application can be developed and tested entirely on a local machine before considering deployment.

---

# 📊 End-to-End Flow

```text
                     USER
                       │
                       ▼
               ┌───────────────┐
               │   Next.js UI  │
               └───────┬───────┘
                       │
                       ▼
                Upload PDF
                       │
                       ▼
              ┌────────────────┐
              │ Fastify Server │
              └───────┬────────┘
                      │
                      ▼
                PDF Parsing
                      │
                      ▼
                 Chunk Text
                      │
                      ▼
             Gemini Embeddings
                      │
                      ▼
             Supabase + pgvector
                      │
                      │
               User asks question
                      │
                      ▼
             Gemini Query Embedding
                      │
                      ▼
             Vector Similarity Search
                      │
                      ▼
              Relevant PDF Chunks
                      │
                      ▼
                 LangGraph
                      │
                      ▼
              Gemini Generation
                      │
                      ▼
              Grounded Answer
                      │
              ┌───────┴────────┐
              ▼                ▼
           Answer           Sources
              │                │
              └───────┬────────┘
                      ▼
                 Next.js UI
```

---

# 🏁 Project Status

The core application is fully functional and has been tested locally.

Verified functionality includes:

- [x] Next.js frontend
- [x] Fastify backend
- [x] PDF upload
- [x] PDF text extraction
- [x] Text chunking
- [x] Gemini embeddings
- [x] Supabase vector storage
- [x] Semantic retrieval
- [x] LangGraph RAG workflow
- [x] Gemini answer generation
- [x] Grounded responses
- [x] Out-of-document question handling
- [x] Multiple PDF conversations
- [x] Thread/document isolation
- [x] Source references
- [x] Page references
- [x] Comparison questions
- [x] Conversation persistence
- [x] Markdown responses
- [x] Loading states
- [x] Automatic chat scrolling
- [x] Backend health check
- [x] Backend TypeScript typecheck
- [x] Frontend production build

---

# 👨‍💻 Author

Built as a modern full-stack AI/RAG project using:

```text
Next.js
React
TypeScript
Fastify
LangChain
LangGraph
Gemini
Supabase
PostgreSQL
pgvector
```

---

# 📄 License

This project is intended for educational and personal development purposes.

Add an appropriate open-source license if you decide to distribute the project publicly.
