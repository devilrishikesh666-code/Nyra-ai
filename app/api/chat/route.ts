import { NextRequest, NextResponse } from "next/server";
import { createClient, getProvider } from "@/lib/provider";
import { extractFacts, loadMemory, memoryPrompt, recordTurn, saveMemory } from "@/lib/memory";
import { pruneRateLimits, rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";

const MAX_MESSAGE_CHARS = 2000;
const MAX_MESSAGES = 12;

function clientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

type IncomingMessage = { role: "user" | "assistant"; content: string };

export async function POST(request: NextRequest) {
  pruneRateLimits();
  const ip = clientIp(request);
  const limit = rateLimit(`chat:${ip}`, 20, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many messages. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(Math.ceil(limit.retryAfterMs / 1000)) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send a message to begin." }, { status: 400 });
  }

  const rawMessages = (body as { messages?: unknown })?.messages;
  if (!Array.isArray(rawMessages)) {
    return NextResponse.json({ error: "Send a message to begin." }, { status: 400 });
  }

  const safeMessages: IncomingMessage[] = rawMessages
    .filter(
      (m): m is IncomingMessage =>
        typeof m === "object" &&
        m !== null &&
        ((m as IncomingMessage).role === "user" || (m as IncomingMessage).role === "assistant") &&
        typeof (m as IncomingMessage).content === "string"
    )
    .slice(-MAX_MESSAGES)
    .map((m) => ({
      role: m.role,
      content: m.content.replace(/\0/g, "").slice(0, MAX_MESSAGE_CHARS)
    }));
  if (!safeMessages.length) {
    return NextResponse.json({ error: "Send a message to begin." }, { status: 400 });
  }

  const client = createClient();
  if (!client) {
    return NextResponse.json(
      { error: "Add an OPENROUTER_API_KEY or OPENAI_API_KEY to .env.local to activate AI chat." },
      { status: 503 }
    );
  }
  const provider = getProvider();

  const memory = await loadMemory();
  const lastUser = [...safeMessages].reverse().find((m) => m.role === "user");
  if (lastUser) {
    const newFacts = extractFacts(lastUser.content);
    let changed = false;
    for (const [key, value] of Object.entries(newFacts)) {
      if (memory.facts[key] !== value) {
        memory.facts[key] = value;
        changed = true;
      }
    }
    recordTurn(memory, "user", lastUser.content);
    if (changed) await saveMemory(memory);
  }

  const memoryText = memoryPrompt(memory);
  const systemPrompt =
    "You are Nyra, a friendly, thoughtful AI assistant. Speak warmly and naturally, with concise helpful answers. " +
    "You are an AI, not a human. Do not claim to have feelings, a body, or personal experiences. " +
    "Keep the conversation safe and age-appropriate." +
    (memoryText ? `\n\n${memoryText}` : "");

  try {
    const completion = await client.chat.completions.create({
      model: provider.model,
      messages: [{ role: "system", content: systemPrompt }, ...safeMessages],
      temperature: 0.75,
      max_tokens: 700
    });
    const reply =
      completion.choices[0]?.message?.content || "I couldn't form a reply. Please try again.";
    recordTurn(memory, "assistant", reply);
    await saveMemory(memory);
    return NextResponse.json({ reply });
  } catch (error) {
    // Never log or return provider keys or raw provider errors.
    console.error("Chat API error");
    return NextResponse.json(
      { error: "The AI service is temporarily unavailable. Please try again." },
      { status: 500 }
    );
  }
}
