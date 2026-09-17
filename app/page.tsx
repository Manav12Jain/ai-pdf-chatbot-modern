'use client';

import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://127.0.0.1:2024';

type Source = {
  filename: string;
  page: number | null;
  similarity: number;
};

type Message = {
  role: 'user' | 'assistant';
  content: string;
  sources?: Source[];
};

type Conversation = {
  id: string;
  title: string;
  threadId: string;
  filename: string | null;
  messages: Message[];
  documentStatus: 'ready' | 'uploading' | 'error' | 'none';
};

const STORAGE_KEY = 'pdf-intelligence-conversations';
const ACTIVE_CONVERSATION_KEY = 'pdf-intelligence-active-conversation';

function createConversation(): Conversation {
  return {
    id: crypto.randomUUID(),
    title: 'New conversation',
    threadId: '',
    filename: null,
    messages: [],
    documentStatus: 'none',
  };
}

export default function Home() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState('');

  const [file, setFile] = useState<File | null>(null);
  const [documentReady, setDocumentReady] = useState(false);
  const [question, setQuestion] = useState('');
  const [uploading, setUploading] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');

  const activeConversation = conversations.find(
    (conversation) => conversation.id === activeConversationId,
  );

  const messages = activeConversation?.messages ?? [];
  const threadId = activeConversation?.threadId ?? '';

  /*
   * Load saved conversations when the app starts.
   */
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);

      if (saved) {
        const parsed = JSON.parse(saved) as Conversation[];

        if (Array.isArray(parsed) && parsed.length > 0) {
          const firstConversation = parsed[0];

          setConversations(parsed);

          const savedActiveId = localStorage.getItem(
            ACTIVE_CONVERSATION_KEY,
          );

          const activeId =
            savedActiveId &&
              parsed.some((conversation) => conversation.id === savedActiveId)
              ? savedActiveId
              : firstConversation.id;

          const active = parsed.find(
            (conversation) => conversation.id === activeId,
          ) ?? firstConversation;

          setActiveConversationId(activeId);

          setDocumentReady(
            Boolean(
              active.threadId &&
              active.filename,
            ),
          );

          return;
        }
      }
    } catch {
      console.error('Failed to load saved conversations.');
    }

    const firstConversation = createConversation();

    setConversations([firstConversation]);
    setActiveConversationId(firstConversation.id);
    setDocumentReady(false);
  }, []);

  /*
   * Save conversations whenever they change.
   */
  useEffect(() => {
    if (conversations.length === 0) {
      return;
    }

    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(conversations),
      );
    } catch {
      console.error('Failed to save conversations.');
    }
  }, [conversations]);

  useEffect(() => {
    if (!activeConversationId) {
      return;
    }

    try {
      localStorage.setItem(
        ACTIVE_CONVERSATION_KEY,
        activeConversationId,
      );
    } catch {
      console.error(
        'Failed to save active conversation.',
      );
    }
  }, [activeConversationId]);

  /*
  * Automatically scroll to the newest message.
  */
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'end',
    });
  }, [messages, asking]);

  /*
   * Update the active conversation.
   */
  function updateActiveConversation(
    updates: Partial<Conversation>,
  ) {
    setConversations((previous) =>
      previous.map((conversation) =>
        conversation.id === activeConversationId
          ? {
            ...conversation,
            ...updates,
          }
          : conversation,
      ),
    );
  }

  async function uploadPdf(selectedFile: File) {
    if (selectedFile.type !== 'application/pdf') {
      setError('Please select a PDF file.');
      return;
    }

    setError('');
    setUploading(true);
    setFile(selectedFile);

    updateActiveConversation({
      filename: selectedFile.name,
      documentStatus: 'uploading',
    });

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);

      const response = await fetch(`${API_URL}/api/upload`, {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Upload failed.');
      }

      const welcomeMessage: Message = {
        role: 'assistant',
        content: `I've indexed "${data.filename}" successfully. It contains ${data.chunksStored} searchable sections. Ask me anything about the document.`,
      };

      updateActiveConversation({
        title: data.filename,
        threadId: data.threadId,
        filename: data.filename,
        messages: [welcomeMessage],
        documentStatus: 'ready',
      });

      setDocumentReady(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong while uploading the PDF.',
      );

      setFile(null);
      setDocumentReady(false);

      updateActiveConversation({
        documentStatus: 'error',
      });
    } finally {
      setUploading(false);
    }
  }

  async function askQuestion() {
    const trimmedQuestion = question.trim();

    if (!trimmedQuestion || !threadId || asking) {
      return;
    }

    setError('');
    setQuestion('');

    const userMessage: Message = {
      role: 'user',
      content: trimmedQuestion,
    };

    setConversations((previous) =>
      previous.map((conversation) => {
        if (conversation.id !== activeConversationId) {
          return conversation;
        }

        return {
          ...conversation,
          title:
            conversation.title === 'New conversation'
              ? trimmedQuestion.slice(0, 40)
              : conversation.title,
          messages: [...conversation.messages, userMessage],
        };
      }),
    );

    setAsking(true);

    try {
      const response = await fetch(`${API_URL}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          question: trimmedQuestion,
          threadId,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || 'Failed to get an answer.',
        );
      }

      const assistantMessage: Message = {
        role: 'assistant',
        content: data.answer,
        sources: data.sources,
      };

      setConversations((previous) =>
        previous.map((conversation) =>
          conversation.id === activeConversationId
            ? {
              ...conversation,
              messages: [
                ...conversation.messages,
                assistantMessage,
              ],
            }
            : conversation,
        ),
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong while asking the question.',
      );
    } finally {
      setAsking(false);
    }
  }

  function handleFileChange(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const selectedFile = event.target.files?.[0];

    if (selectedFile) {
      void uploadPdf(selectedFile);
    }
  }

  function startNewChat() {
    const newConversation = createConversation();

    setConversations((previous) => [
      newConversation,
      ...previous,
    ]);

    setActiveConversationId(newConversation.id);

    setFile(null);
    setDocumentReady(false);
    setQuestion('');
    setError('');

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function selectConversation(id: string) {
    const selectedConversation = conversations.find(
      (conversation) => conversation.id === id,
    );

    if (!selectedConversation) {
      return;
    }

    setActiveConversationId(id);

    setFile(null);
    setDocumentReady(
      Boolean(
        selectedConversation.threadId &&
        selectedConversation.filename,
      ),
    );

    setQuestion('');
    setError('');

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function deleteConversation(id: string) {
    setConversations((previous) => {
      const remaining = previous.filter(
        (conversation) => conversation.id !== id,
      );

      if (id === activeConversationId) {
        if (remaining.length > 0) {
          const nextConversation = remaining[0];

          setActiveConversationId(nextConversation.id);
          setFile(null);
          setDocumentReady(
            Boolean(
              nextConversation.threadId &&
              nextConversation.filename,
            ),
          );
        } else {
          const newConversation = createConversation();

          setActiveConversationId(newConversation.id);
          setFile(null);
          setDocumentReady(false);

          return [newConversation];
        }
      }

      return remaining;
    });

    setQuestion('');
    setError('');

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  return (
    <main className="h-screen overflow-hidden bg-[#08090c] text-white">
      <div className="flex h-screen overflow-hidden">
        {/* Sidebar */}
        <aside className="hidden h-screen w-72 shrink-0 overflow-hidden border-r border-white/10 bg-[#0d0f13] p-5 md:flex md:flex-col">
          <div className="mb-8">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white font-bold text-black">
                AI
              </div>

              <div>
                <h1 className="font-semibold">
                  PDF Intelligence
                </h1>

                <p className="text-xs text-white/40">
                  AI document assistant
                </p>
              </div>
            </div>
          </div>

          <button
            onClick={startNewChat}
            className="mb-5 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-left text-sm transition hover:bg-white/10"
          >
            + New conversation
          </button>

          {/* Conversations */}
          <div className="mb-5 min-h-0 flex-1 overflow-y-auto">
            <p className="mb-3 text-xs font-medium uppercase tracking-wider text-white/40">
              Conversations
            </p>

            <div className="space-y-2">
              {conversations.map((conversation) => (
                <div
                  key={conversation.id}
                  className={`group flex items-center gap-2 rounded-xl border px-2 py-2 transition ${conversation.id === activeConversationId
                    ? 'border-white/15 bg-white/10'
                    : 'border-transparent hover:border-white/10 hover:bg-white/5'
                    }`}
                >
                  <button
                    onClick={() =>
                      selectConversation(conversation.id)
                    }
                    className="min-w-0 flex-1 px-1 text-left"
                  >
                    <p className="truncate text-sm font-medium text-white/90">
                      {conversation.title}
                    </p>

                    <p className="mt-1 truncate text-xs text-white/35">
                      {conversation.filename
                        ? conversation.filename
                        : 'No PDF uploaded'}
                    </p>
                  </button>

                  <button
                    onClick={(event) => {
                      event.stopPropagation();
                      deleteConversation(conversation.id);
                    }}
                    title="Delete conversation"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/25 opacity-0 transition hover:bg-white/10 hover:text-red-300 group-hover:opacity-100"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Current document */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-white/40">
              Current document
            </p>

            {activeConversation?.filename ? (
              <>
                <p className="truncate text-sm font-medium">
                  {activeConversation.filename}
                </p>

                <div className="mt-2 flex items-center gap-2">
                  <span
                    className={`h-2 w-2 rounded-full ${activeConversation.documentStatus ===
                      'ready'
                      ? 'bg-emerald-400'
                      : activeConversation.documentStatus ===
                        'uploading'
                        ? 'animate-pulse bg-yellow-400'
                        : 'bg-red-400'
                      }`}
                  />

                  <p className="text-xs text-white/50">
                    {activeConversation.documentStatus ===
                      'ready'
                      ? 'Indexed and ready'
                      : activeConversation.documentStatus ===
                        'uploading'
                        ? 'Uploading and indexing...'
                        : 'Upload failed'}
                  </p>
                </div>
              </>
            ) : (
              <p className="text-sm text-white/40">
                No PDF uploaded
              </p>
            )}
          </div>

          <div className="mt-4 text-xs text-white/30">
            Powered by Gemini + LangGraph + Supabase
          </div>
        </aside>

        {/* Main */}
        <section className="flex h-screen min-h-0 flex-1 flex-col overflow-hidden">
          {/* Header */}
          <header className="flex items-center justify-between border-b border-white/10 px-5 py-4 md:px-8">
            <div>
              <h2 className="text-lg font-semibold">
                Document Chat
              </h2>

              <p className="text-xs text-white/40">
                Ask questions grounded in your PDF
              </p>
            </div>

            <button
              onClick={() =>
                fileInputRef.current?.click()
              }
              disabled={uploading}
              className="rounded-xl bg-white px-4 py-2.5 text-sm font-medium text-black transition hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {uploading ? 'Uploading...' : 'Upload PDF'}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf"
              onChange={handleFileChange}
              className="hidden"
            />
          </header>

          {/* Chat */}
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-8 md:px-8">
            <div className="mx-auto max-w-4xl">
              {messages.length === 0 ? (
                <div className="flex min-h-[65vh] flex-col items-center justify-center text-center">
                  <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-3xl border border-white/10 bg-white/5 text-2xl">
                    ✦
                  </div>

                  <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">
                    Chat with your PDF
                  </h2>

                  <p className="mt-3 max-w-xl text-sm leading-6 text-white/45 md:text-base">
                    Upload a document and ask questions about
                    its contents. Answers are generated using
                    retrieved sections from your PDF.
                  </p>

                  <button
                    onClick={() =>
                      fileInputRef.current?.click()
                    }
                    className="mt-8 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-black transition hover:bg-white/90"
                  >
                    Choose a PDF
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  {messages.map((message, index) => (
                    <div
                      key={index}
                      className={
                        message.role === 'user'
                          ? 'flex justify-end'
                          : 'flex justify-start'
                      }
                    >
                      <div
                        className={
                          message.role === 'user'
                            ? 'max-w-[85%] rounded-2xl rounded-br-md bg-white px-5 py-3.5 text-sm leading-6 text-black'
                            : 'max-w-[90%] rounded-2xl rounded-bl-md border border-white/10 bg-white/[0.04] px-5 py-4 text-sm leading-7 text-white/90'
                        }
                      >
                        {message.role === 'assistant' ? (
                          <div className="prose prose-invert max-w-none text-sm leading-7 prose-headings:mb-3 prose-headings:mt-5 prose-headings:font-semibold prose-p:my-3 prose-ul:my-3 prose-ol:my-3 prose-li:my-1 prose-strong:text-white prose-code:rounded prose-code:bg-black/30 prose-code:px-1.5 prose-code:py-0.5 prose-code:text-white/90 prose-pre:my-4 prose-pre:overflow-x-auto prose-pre:rounded-xl prose-pre:border prose-pre:border-white/10 prose-pre:bg-black/30 prose-pre:p-4">
                            <ReactMarkdown
                              remarkPlugins={[remarkGfm]}
                            >
                              {message.content}
                            </ReactMarkdown>
                          </div>
                        ) : (
                          <p className="whitespace-pre-wrap">
                            {message.content}
                          </p>
                        )}

                        {message.sources &&
                          message.sources.length > 0 && (
                            <div className="mt-4 border-t border-white/10 pt-3">
                              <p className="mb-2 text-xs font-medium uppercase tracking-wider text-white/35">
                                Sources
                              </p>

                              <div className="space-y-2">
                                {message.sources.map(
                                  (source, sourceIndex) => (
                                    <div
                                      key={sourceIndex}
                                      className="rounded-lg bg-black/20 px-3 py-2 text-xs text-white/50"
                                    >
                                      <span className="font-medium text-white/70">
                                        {source.filename}
                                      </span>

                                      {source.page && (
                                        <span>
                                          {' '}
                                          · Page {source.page}
                                        </span>
                                      )}
                                    </div>
                                  ),
                                )}
                              </div>
                            </div>
                          )}
                      </div>
                    </div>
                  ))}

                  {asking && (
                    <div className="flex justify-start">
                      <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-white/10 bg-white/[0.04] px-5 py-4">
                        <span className="h-2 w-2 animate-bounce rounded-full bg-white/40 [animation-delay:-0.3s]" />
                        <span className="h-2 w-2 animate-bounce rounded-full bg-white/40 [animation-delay:-0.15s]" />
                        <span className="h-2 w-2 animate-bounce rounded-full bg-white/40" />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div ref={messagesEndRef} />
              {error && (
                <div className="mt-6 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                  {error}
                </div>
              )}
            </div>
          </div>

          {/* Input */}
          <div className="shrink-0 border-t border-white/10 bg-[#08090c] p-4 md:p-6">
            <div className="mx-auto max-w-4xl">
              <div className="flex items-end gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-2 shadow-2xl">
                <textarea
                  value={question}
                  onChange={(event) =>
                    setQuestion(event.target.value)
                  }
                  onKeyDown={(event) => {
                    if (
                      event.key === 'Enter' &&
                      !event.shiftKey
                    ) {
                      event.preventDefault();
                      void askQuestion();
                    }
                  }}
                  disabled={!documentReady || asking}
                  placeholder={
                    documentReady
                      ? 'Ask anything about your PDF...'
                      : 'Upload a PDF to start chatting...'
                  }
                  rows={1}
                  className="max-h-32 min-h-12 flex-1 resize-none bg-transparent px-3 py-3 text-sm outline-none placeholder:text-white/25 disabled:cursor-not-allowed"
                />

                <button
                  onClick={() => void askQuestion()}
                  disabled={
                    !documentReady ||
                    !question.trim() ||
                    asking
                  }
                  className="rounded-xl bg-white px-5 py-3 text-sm font-semibold text-black transition hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  Send
                </button>
              </div>

              <p className="mt-2 text-center text-[11px] text-white/25">
                AI responses are based on the uploaded document.
                Press Enter to send · Shift + Enter for a new
                line.
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}