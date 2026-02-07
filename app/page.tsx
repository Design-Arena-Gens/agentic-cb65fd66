"use client";

import { useEffect, useRef, useState } from "react";

type Message = {
  role: "user" | "assistant";
  content: string;
  timestamp: number;
};

type UploadStatus = "idle" | "uploading" | "success" | "error";

const fetchSession = async (existingId?: string | null) => {
  const params = existingId ? `?id=${existingId}` : "";
  const response = await fetch(`/api/session${params}`, {
    method: "GET",
    cache: "no-store"
  });
  if (!response.ok) {
    throw new Error("Failed to initialize session.");
  }

  const data = await response.json();
  return data.session.id as string;
};

export default function HomePage() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [uploadStatus, setUploadStatus] = useState<UploadStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messageEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const initialize = async () => {
      const storedId = typeof window !== "undefined" ? localStorage.getItem("book-session") : null;
      try {
        const id = await fetchSession(storedId);
        setSessionId(id);
        localStorage.setItem("book-session", id);
      } catch (initError) {
        console.error(initError);
        setError("Unable to prepare your agent. Refresh and try again.");
      }
    };

    void initialize();
  }, []);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleUpload = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!sessionId) {
      setError("Session is not ready yet. Wait a moment and try again.");
      return;
    }

    const file = fileInputRef.current?.files?.[0];
    if (!file) {
      setError("Choose a book to upload first.");
      return;
    }

    setUploadStatus("uploading");
    setError(null);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("sessionId", sessionId);

    const response = await fetch("/api/upload", {
      method: "POST",
      body: formData
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({ error: "Upload failed." }));
      setError(payload.error ?? "Upload failed.");
      setUploadStatus("error");
      return;
    }

    const data = await response.json();
    setUploadStatus("success");
    setMessages((prev) => [
      ...prev,
      {
        role: "assistant",
        content: `Loaded "${data.metadata.fileName}" with ${data.metadata.chunkCount} knowledge sections. Ask anything!`,
        timestamp: Date.now()
      }
    ]);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleAsk = async () => {
    if (!question.trim()) {
      return;
    }

    if (!sessionId) {
      setError("Session is not ready yet. Wait a moment and try again.");
      return;
    }

    const userMessage: Message = {
      role: "user",
      content: question.trim(),
      timestamp: Date.now()
    };

    setMessages((prev) => [...prev, userMessage]);
    setQuestion("");

    const response = await fetch("/api/query", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        sessionId,
        question: userMessage.content
      })
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({ error: "Question failed." }));
      const fallback: Message = {
        role: "assistant",
        content: payload.error ?? "I ran into an issue answering that. Try again later.",
        timestamp: Date.now()
      };
      setMessages((prev) => [...prev, fallback]);
      return;
    }

    const payload = await response.json();
    const assistantMessage: Message = {
      role: "assistant",
      content: payload.answer ?? "I couldn't find anything relevant in the book.",
      timestamp: Date.now()
    };
    setMessages((prev) => [...prev, assistantMessage]);
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        minHeight: "100vh",
        padding: "3rem 1.5rem",
        maxWidth: "960px",
        margin: "0 auto"
      }}
    >
      <header style={{ textAlign: "center", marginBottom: "2.5rem" }}>
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.75rem",
            padding: "0.5rem 0.75rem",
            borderRadius: "9999px",
            background: "rgba(148, 163, 184, 0.08)",
            border: "1px solid rgba(148, 163, 184, 0.3)",
            marginBottom: "1.5rem",
            fontSize: "0.85rem"
          }}
        >
          <span style={{ display: "inline-block", width: "0.75rem", height: "0.75rem", background: "#22d3ee", borderRadius: "9999px" }} />
          <span>Agentic Book Assistant</span>
        </div>
        <h1 style={{ fontSize: "2.5rem", margin: "0", color: "#f8fafc" }}>
          Upload a book. Ask anything.
        </h1>
        <p style={{ marginTop: "1rem", color: "#94a3b8", maxWidth: "640px", marginLeft: "auto", marginRight: "auto" }}>
          Bring your own textbooks, manuals, or stories. Your private AI agent ingests the content
          and delivers grounded answers in seconds.
        </p>
      </header>

      <section
        style={{
          background: "rgba(15, 23, 42, 0.65)",
          borderRadius: "1.5rem",
          padding: "2rem",
          border: "1px solid rgba(148, 163, 184, 0.2)",
          backdropFilter: "blur(12px)",
          marginBottom: "2rem"
        }}
      >
        <form onSubmit={handleUpload} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <label
            htmlFor="book"
            style={{
              fontWeight: 600,
              color: "#e2e8f0",
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-start",
              gap: "0.5rem"
            }}
          >
            Upload a book (PDF, TXT, Markdown)
            <input
              id="book"
              name="book"
              type="file"
              accept=".pdf,.txt,.md,.markdown"
              ref={fileInputRef}
              style={{
                width: "100%",
                padding: "0.75rem",
                borderRadius: "0.75rem",
                border: "1px dashed rgba(148, 163, 184, 0.4)",
                background: "rgba(15, 23, 42, 0.4)",
                color: "#e2e8f0"
              }}
            />
          </label>
          <button
            type="submit"
            style={{
              display: "inline-flex",
              justifyContent: "center",
              alignItems: "center",
              padding: "0.75rem 1.25rem",
              borderRadius: "0.75rem",
              border: "none",
              fontWeight: 600,
              background: uploadStatus === "uploading" ? "rgba(94, 234, 212, 0.4)" : "linear-gradient(135deg, #22d3ee, #818cf8)",
              color: "#0f172a",
              cursor: uploadStatus === "uploading" ? "wait" : "pointer"
            }}
            disabled={uploadStatus === "uploading"}
          >
            {uploadStatus === "uploading" ? "Processing…" : "Load book"}
          </button>
          {uploadStatus === "success" && (
            <p style={{ color: "#4ade80", fontSize: "0.9rem" }}>
              Book processed successfully. Ask away!
            </p>
          )}
          {error && (
            <p style={{ color: "#f87171", fontSize: "0.9rem" }}>
              {error}
            </p>
          )}
        </form>
      </section>

      <section
        style={{
          flexGrow: 1,
          display: "flex",
          flexDirection: "column",
          gap: "1.5rem",
          background: "rgba(15, 23, 42, 0.65)",
          borderRadius: "1.5rem",
          border: "1px solid rgba(148, 163, 184, 0.2)",
          padding: "2rem",
          backdropFilter: "blur(12px)"
        }}
      >
        <div
          style={{
            flexGrow: 1,
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: "1rem",
            maxHeight: "50vh"
          }}
        >
          {messages.length === 0 && (
            <div
              style={{
                border: "1px dashed rgba(148, 163, 184, 0.3)",
                borderRadius: "1rem",
                padding: "1.5rem",
                color: "#94a3b8",
                textAlign: "center"
              }}
            >
              Upload a book above, then ask questions like:
              <div style={{ marginTop: "1rem", display: "flex", justifyContent: "center", gap: "0.75rem", flexWrap: "wrap" }}>
                <span style={{ background: "rgba(96, 165, 250, 0.15)", padding: "0.5rem 0.75rem", borderRadius: "9999px" }}>
                  "Summarize chapter 3"
                </span>
                <span style={{ background: "rgba(96, 165, 250, 0.15)", padding: "0.5rem 0.75rem", borderRadius: "9999px" }}>
                  "What are the key ideas about photosynthesis?"
                </span>
                <span style={{ background: "rgba(96, 165, 250, 0.15)", padding: "0.5rem 0.75rem", borderRadius: "9999px" }}>
                  "Explain the protagonist's goal"
                </span>
              </div>
            </div>
          )}
          {messages.map((message) => (
            <div
              key={message.timestamp}
              style={{
                alignSelf: message.role === "user" ? "flex-end" : "flex-start",
                background: message.role === "user" ? "rgba(94, 234, 212, 0.15)" : "rgba(129, 140, 248, 0.12)",
                padding: "1rem",
                borderRadius: "1rem",
                maxWidth: "80%",
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
                border: "1px solid rgba(148, 163, 184, 0.3)"
              }}
            >
              {message.content}
            </div>
          ))}
          <div ref={messageEndRef} />
        </div>
        <div
          style={{
            display: "flex",
            gap: "1rem",
            alignItems: "center"
          }}
        >
          <input
            type="text"
            placeholder="Ask something about your book…"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void handleAsk();
              }
            }}
            style={{
              flexGrow: 1,
              padding: "0.85rem 1rem",
              borderRadius: "0.75rem",
              border: "1px solid rgba(148, 163, 184, 0.3)",
              background: "rgba(15, 23, 42, 0.4)",
              color: "#e2e8f0"
            }}
          />
          <button
            type="button"
            onClick={() => void handleAsk()}
            style={{
              padding: "0.85rem 1.7rem",
              borderRadius: "0.75rem",
              border: "none",
              fontWeight: 600,
              background: "linear-gradient(135deg, #22d3ee, #818cf8)",
              color: "#0f172a",
              cursor: "pointer"
            }}
          >
            Ask
          </button>
        </div>
      </section>
    </div>
  );
}
