import { NextRequest } from "next/server";

export const runtime = "nodejs";

type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

type OpenAIChunk = {
  choices?: Array<{
    delta?: { content?: string; reasoning?: string };
    message?: { content?: string };
  }>;
};

type JsonResponse = {
  choices?: Array<{
    delta?: { content?: string; reasoning?: string };
    message?: { content?: string };
  }>;
  content?: string;
  text?: string;
};

function resolveApiKey(req: NextRequest, bodyApiKey?: string | null) {
  const headerKey = req.headers.get("x-openrouter-key");
  const resolvedKey = bodyApiKey?.trim() || headerKey?.trim() || process.env.OPENROUTER_API_KEY || process.env.NEXT_PUBLIC_OPENROUTER_API_KEY || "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";
  return resolvedKey || "";
}

function extractContentFromJson(json: JsonResponse): string {
  const choice = json?.choices?.[0];
  const fromDelta = choice?.delta?.content; // ignore delta.reasoning
  const fromMessage = choice?.message?.content;
  const fromRoot = json?.content || json?.text;
  let content: string | string[] = fromDelta ?? fromMessage ?? fromRoot ?? "";

  if (Array.isArray(content)) {
    content = content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object") {
          return (part as { text?: string; content?: string }).text || (part as { text?: string; content?: string }).content || "";
        }
        return "";
      })
      .join("");
  }

  if (typeof content !== "string") {
    content = String(content || "");
  }

  return content;
}

export async function POST(req: NextRequest) {
  let body: { model?: string; messages?: ChatMessage[]; prompt?: string; apiKey?: string; maxTokens?: number; temperature?: number };
  try {
    body = await req.json();
  } catch {
    return new Response("Invalid JSON body", { status: 400 });
  }

  const apiKey = resolveApiKey(req, body.apiKey || null);
  console.log("API Key Debug:", {
    bodyApiKey: body.apiKey ? `${body.apiKey.substring(0, 10)}...` : "undefined",
    headerKey: req.headers.get("x-openrouter-key") ? "present" : "missing",
    envKey: process.env.OPENROUTER_API_KEY ? "present" : "missing",
    nextPublicKey: process.env.NEXT_PUBLIC_OPENROUTER_API_KEY ? "present" : "missing",
    resolvedKey: apiKey ? `${apiKey.substring(0, 10)}...` : "missing"
  });
  
  if (!apiKey) {
    return new Response("Missing OPENROUTER_API_KEY", { status: 500 });
  }

  const model = body.model;
  const messages: ChatMessage[] = body.messages ?? (body.prompt ? [{ role: "user", content: body.prompt }] : []);

  // Inject a system prompt to suppress chain-of-thought and reasoning disclosures
  const systemPreamble: ChatMessage = {
    role: "system",
    content:
      "You are a helpful assistant. Return only the final answer to the user. Do not include analysis, chain-of-thought, planning, or internal reasoning. Avoid meta commentary and headings like 'Processing User Input' or 'Composing a Response'.",
  };
  const messagesWithSystem: ChatMessage[] =
    messages.length > 0 && messages[0].role === "system"
      ? messages
      : [systemPreamble, ...messages];

  if (!model || !messages || messages.length === 0) {
    return new Response("Required: model and messages or prompt", { status: 400 });
  }

  // Use a conservative default to avoid credit errors; allow override via body
  const max_tokens = typeof body.maxTokens === "number" && body.maxTokens > 0 ? Math.floor(body.maxTokens) : 512;
  const temperature = typeof body.temperature === "number" ? body.temperature : 0.7;

  const referer = req.headers.get("origin") || "http://localhost";

  const upstream = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      "HTTP-Referer": referer,
      "X-Title": "MultiMind",
    },
    body: JSON.stringify({
      model,
      messages: messagesWithSystem,
      stream: true,
      max_tokens,
      temperature,
    }),
  });

  if (!upstream.ok || !upstream.body) {
    const text = await upstream.text().catch(() => "");
    return new Response(text || "Upstream error", { status: upstream.status || 500 });
  }

  const contentType = upstream.headers.get("content-type") || "";
  const isSSE = contentType.includes("text/event-stream");

  if (!isSSE) {
    // Provider returned a non-streaming JSON response. Extract the content and return as plain text.
    try {
      const json = await upstream.json();
      const content = extractContentFromJson(json);
      return new Response(content, {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          "X-Accel-Buffering": "no",
        },
      });
    } catch {
      const text = await upstream.text().catch(() => "");
      return new Response(text, {
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }
  }

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let buffer = "";
      const reader = upstream.body!.getReader();

      const read = () => {
        reader
          .read()
          .then(({ value, done }) => {
            if (done) {
              controller.close();
              return;
            }
            const chunk = decoder.decode(value, { stream: true });
            buffer += chunk;

            const lines = buffer.split(/\n/);
            // keep last partial line in buffer
            buffer = lines.pop() || "";

            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed) continue;
              if (trimmed.startsWith("data:")) {
                const data = trimmed.slice(5).trim();
                if (data === "[DONE]") {
                  controller.close();
                  reader.cancel();
                  return;
                }
                try {
                  const json: OpenAIChunk = JSON.parse(data);
                  const token = extractContentFromJson(json);
                  if (token) {
                    controller.enqueue(encoder.encode(token));
                  }
                } catch {
                  // ignore non-JSON keepalive lines
                }
              } else {
                // Some providers may send raw JSON without data: prefix per line
                try {
                  const jsonObj = JSON.parse(trimmed);
                  const token = extractContentFromJson(jsonObj);
                  if (token) controller.enqueue(encoder.encode(token));
                } catch {}
              }
            }

            read();
          })
          .catch((err) => {
            controller.error(err);
          });
      };
      read();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}


