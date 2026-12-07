import OpenAI from "openai";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json({ error: "Add your OPENAI_API_KEY to .env.local to activate AI chat." }, { status: 503 });
    }
    const body = await request.json();
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const safeMessages = messages
      .filter((m: any) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .slice(-12)
      .map((m: any) => ({ role: m.role, content: m.content.slice(0, 4000) }));
    if (!safeMessages.length) return NextResponse.json({ error: "Send a message to begin." }, { status: 400 });

    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const completion = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
      messages: [
        { role: "system", content: "You are Nyra, a friendly, thoughtful AI assistant. Speak warmly and naturally, with concise helpful answers. You are an AI, not a human. Do not claim to have feelings, a body, or personal experiences. Keep the conversation safe and age-appropriate." },
        ...safeMessages
      ],
      temperature: 0.75,
      max_tokens: 700
    });
    return NextResponse.json({ reply: completion.choices[0]?.message?.content || "I couldn't form a reply. Please try again." });
  } catch (error) {
    console.error("Chat API error:", error);
    return NextResponse.json({ error: "The AI service is temporarily unavailable. Please try again." }, { status: 500 });
  }
}
