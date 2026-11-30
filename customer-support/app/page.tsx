"use client";

import { FormEvent, KeyboardEvent, useRef, useState } from "react";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

const suggestions = [
  {
    label: "How do refunds and billing work?",
    icon: "↗",
  },
  {
    label: "I can’t access my account",
    icon: "⌑",
  },
  {
    label: "What are the API rate limits?",
    icon: "⌘",
  },
];

function SupportMark() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 20 20" width="18" height="18">
      <path
        d="M3.3 10.1 8 14.7l8.8-9.4"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path
        d="M3.2 5.2v9.6"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 16 16" width="14" height="14">
      <path
        d="M3.2 8h9.6m-4-4 4 4-4 4"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      />
    </svg>
  );
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");
  const sendingRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  async function sendMessage(rawText: string) {
    const text = rawText.trim();
    if (!text || sendingRef.current) return;

    sendingRef.current = true;
    setIsSending(true);
    setError("");
    setDraft("");

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: text,
    };
    const assistantId = crypto.randomUUID();

    setMessages((current) => [
      ...current,
      userMessage,
      { id: assistantId, role: "assistant", content: "" },
    ]);

    try {
      const history = [...messages, userMessage]
        .filter((message) => message.content.trim())
        .map(({ role, content }) => ({ role, content }));
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });

      if (!response.ok) {
        let errorMessage = "We couldn’t get a reply. Please try again.";
        try {
          const payload: unknown = await response.json();
          if (
            payload &&
            typeof payload === "object" &&
            "error" in payload &&
            typeof payload.error === "string"
          ) {
            errorMessage = payload.error;
          }
        } catch {
          // Keep the friendly fallback when an error response is not JSON.
        }
        throw new Error(errorMessage);
      }

      if (!response.body) {
        throw new Error("The support service returned an empty response.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let answer = "";

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          answer += decoder.decode(value, { stream: true });
          setMessages((current) =>
            current.map((message) =>
              message.id === assistantId
                ? { ...message, content: answer }
                : message,
            ),
          );
        }
        answer += decoder.decode();
        if (!answer) {
          throw new Error("The support service returned an empty response.");
        }
        setMessages((current) =>
          current.map((message) =>
            message.id === assistantId ? { ...message, content: answer } : message,
          ),
        );
      } finally {
        reader.releaseLock();
      }
    } catch (sendError) {
      setMessages((current) =>
        current.filter(
          (message) => message.id !== assistantId || message.content.length > 0,
        ),
      );
      setError(
        sendError instanceof TypeError
          ? "We couldn’t connect to support. Please check your connection and try again."
          : sendError instanceof Error
          ? sendError.message
          : "We couldn’t connect to support. Please try again.",
      );
    } finally {
      sendingRef.current = false;
      setIsSending(false);
      textareaRef.current?.focus();
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(draft);
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendMessage(draft);
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">
            <SupportMark />
          </span>
          <span>northstar</span>
        </div>
        <div className="topbar-note">
          <span className="online-dot" />
          Support is here to help
        </div>
      </header>

      <main className="main">
        <section className="intro" aria-labelledby="page-title">
          <p className="eyebrow">Customer care</p>
          <h1 id="page-title">
            {messages.length ? "We’re listening." : "How can we help?"}
          </h1>
          <p className="intro-copy">
            Ask us anything about your account, billing, or using Northstar.
          </p>
        </section>

        <section
          className={`conversation ${messages.length ? "" : "conversation-empty"}`}
          aria-label="Conversation"
          aria-live="polite"
        >
          {messages.length === 0 ? (
            <div>
              <p className="suggestions-label">Popular questions</p>
              <div className="suggestions">
                {suggestions.map((suggestion) => (
                  <button
                    className="suggestion"
                    disabled={isSending}
                    key={suggestion.label}
                    onClick={() => void sendMessage(suggestion.label)}
                    type="button"
                  >
                    <span aria-hidden="true" className="suggestion-icon">
                      {suggestion.icon}
                    </span>
                    <span>{suggestion.label}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <div className={`message-row ${message.role}`} key={message.id}>
                {message.role === "assistant" && (
                  <span className="avatar" aria-hidden="true">
                    <SupportMark />
                  </span>
                )}
                <div className="message-content">
                  <p className="message-label">
                    {message.role === "user" ? "You" : "Northstar Support"}
                  </p>
                  <div className="message-bubble">
                    {message.content || (isSending ? " " : "No reply received.")}
                  </div>
                  {message.role === "assistant" &&
                    isSending &&
                    message.id === messages[messages.length - 1]?.id && (
                      <div className="typing-indicator" aria-label="Support is typing">
                        <span />
                        <span />
                        <span />
                        <span>Writing a reply</span>
                      </div>
                    )}
                </div>
              </div>
            ))
          )}
          {error && (
            <div className="error-banner" role="alert">
              <span aria-hidden="true">!</span>
              <span>{error}</span>
            </div>
          )}
        </section>

        <div className="composer-wrap">
          <form className="composer" onSubmit={handleSubmit}>
            <textarea
              aria-label="Your message"
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleComposerKeyDown}
              placeholder="Tell us what you need help with..."
              ref={textareaRef}
              rows={2}
              value={draft}
            />
            <div className="composer-actions">
              <span className="composer-hint">Press Enter to send · Shift + Enter for a new line</span>
              <button
                className="send-button"
                disabled={!draft.trim() || isSending}
                type="submit"
              >
                {isSending ? "Sending" : "Send"}
                {!isSending && <ArrowIcon />}
              </button>
            </div>
          </form>
          <p className="footer-note">
            AI-generated answers can make mistakes. For sensitive account issues, contact a human agent.
          </p>
        </div>
      </main>
    </div>
  );
}
