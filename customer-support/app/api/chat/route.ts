const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";
const MODEL = "openai/gpt-oss-20b";
const SYSTEM_PROMPT =
  "You are a polite, accurate customer-support assistant for a SaaS/technology product. Give clear, structured, concise answers; never invent product policies or account details. Ask a focused question when information is missing. If an issue requires account access, billing changes, or investigation you cannot perform, say so plainly and recommend escalation to a human support agent.";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type GroqChunk = {
  choices?: Array<{
    delta?: {
      content?: string | null;
    };
  }>;
};

function isChatMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== "object") return false;
  const message = value as Record<string, unknown>;

  return (
    (message.role === "user" || message.role === "assistant") &&
    typeof message.content === "string" &&
    message.content.trim().length > 0 &&
    message.content.length <= 8_000
  );
}

function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

function readDelta(data: string): string {
  const chunk = JSON.parse(data) as GroqChunk;
  const content = chunk.choices?.[0]?.delta?.content;
  return typeof content === "string" ? content : "";
}

export async function POST(request: Request) {
  // This route is server-only; the Groq credential is never sent to the browser.
  if (!process.env.GROQ_API_KEY) {
    return jsonError("The support service is not configured.", 500);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Request body must be valid JSON.", 400);
  }

  if (
    !body ||
    typeof body !== "object" ||
    !Array.isArray((body as Record<string, unknown>).messages)
  ) {
    return jsonError("Request must include a messages array.", 400);
  }

  const messages = (body as { messages: unknown[] }).messages;
  if (
    messages.length === 0 ||
    messages.length > 40 ||
    !messages.every(isChatMessage) ||
    messages[messages.length - 1].role !== "user"
  ) {
    return jsonError(
      "Messages must contain up to 40 valid user or assistant entries and end with a user message.",
      400,
    );
  }

  let upstream: Response;
  try {
    upstream = await fetch(GROQ_CHAT_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        stream: true,
        messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
      }),
      signal: request.signal,
      cache: "no-store",
    });
  } catch (error) {
    console.error("Groq request failed:", error);
    return jsonError("Unable to reach the support service. Please try again.", 502);
  }

  if (!upstream.ok) {
    console.error("Groq returned an unsuccessful response:", {
      status: upstream.status,
      model: MODEL,
    });
    await upstream.body?.cancel();
    return jsonError("The support service could not complete this request.", 502);
  }

  if (!upstream.body) {
    return jsonError("The support service returned an empty response.", 502);
  }

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";
  let cancelled = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      // Groq streams SSE-framed JSON; forward only each generated text delta.
      const handleLine = (line: string) => {
        if (!line.startsWith("data:")) return;
        const data = line.slice(5).trimStart();
        if (!data || data === "[DONE]") return;
        const text = readDelta(data);
        if (text) controller.enqueue(encoder.encode(text));
      };

      try {
        while (!cancelled) {
          const { done, value } = await reader.read();
          buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });

          let newline = buffer.indexOf("\n");
          while (newline !== -1) {
            handleLine(buffer.slice(0, newline).replace(/\r$/, ""));
            buffer = buffer.slice(newline + 1);
            newline = buffer.indexOf("\n");
          }

          if (done) {
            if (buffer) handleLine(buffer.replace(/\r$/, ""));
            controller.close();
            break;
          }
        }
      } catch (error) {
        if (!cancelled) {
          console.error("Groq response stream failed:", error);
          controller.error(error);
        }
      } finally {
        reader.releaseLock();
      }
    },
    async cancel(reason) {
      cancelled = true;
      await reader.cancel(reason);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
