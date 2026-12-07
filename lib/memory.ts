import { promises as fs } from "fs";
import path from "path";

export type MemoryTurn = { role: "user" | "assistant"; content: string; at: string };
export type MemoryData = { facts: Record<string, string>; turns: MemoryTurn[] };

const MEMORY_FILE = path.join(process.cwd(), "data", "memory.json");
const MAX_TURNS = 20;

export function emptyMemory(): MemoryData {
  return { facts: {}, turns: [] };
}

/** Load memory from disk. Missing or corrupt files start empty — never crash chat. */
export async function loadMemory(): Promise<MemoryData> {
  try {
    const raw = await fs.readFile(MEMORY_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<MemoryData>;
    return {
      facts: parsed.facts && typeof parsed.facts === "object" ? parsed.facts : {},
      turns: Array.isArray(parsed.turns) ? parsed.turns.slice(-MAX_TURNS) : []
    };
  } catch {
    return emptyMemory();
  }
}

export async function saveMemory(memory: MemoryData): Promise<void> {
  try {
    await fs.mkdir(path.dirname(MEMORY_FILE), { recursive: true });
    await fs.writeFile(MEMORY_FILE, JSON.stringify(memory, null, 2), "utf8");
  } catch (error) {
    console.error("Memory save failed:", error instanceof Error ? error.message : "unknown error");
  }
}

export async function clearMemory(): Promise<void> {
  await saveMemory(emptyMemory());
}

function clean(value: string): string {
  return value.replace(/[\0\r\n]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
}

/**
 * Extract simple, deterministic facts from a user message.
 * Only plain patterns are used — no free-form LLM extraction, so nothing
 * surprising is ever stored.
 */
export function extractFacts(text: string): Record<string, string> {
  const facts: Record<string, string> = {};

  const name = text.match(/my name is\s+([A-Za-z][\w' .-]{1,40})/i);
  if (name) facts.name = clean(name[1]);

  const like = text.match(/\bi (?:like|love|enjoy|adore)\s+([a-z][^.,;!?]{1,60})/i);
  if (like) {
    const value = clean(like[1]);
    if (value) facts.likes = value;
  }

  const identity = text.match(/\bi am (?:a|an)\s+([a-z][^.,;!?]{1,60})/i);
  if (identity) facts.identity = clean(identity[1]);

  const favourite = text.match(/\bmy (?:favourite|favorite)\s+(\w+)\s+is\s+([^.,;!?]{1,60})/i);
  if (favourite) facts[`favorite_${favourite[1].toLowerCase()}`] = clean(favourite[2]);

  const location = text.match(/\bi live in\s+([^.,;!?]{1,60})/i);
  if (location) facts.location = clean(location[1]);

  return facts;
}

export function recordTurn(memory: MemoryData, role: MemoryTurn["role"], content: string): void {
  memory.turns.push({ role, content: content.slice(0, 2000), at: new Date().toISOString() });
  if (memory.turns.length > MAX_TURNS) memory.turns = memory.turns.slice(-MAX_TURNS);
}

/** Lines to add to the system prompt so Nyra remembers the user. */
export function memoryPrompt(memory: MemoryData): string {
  const lines: string[] = [];
  const entries = Object.entries(memory.facts);
  if (entries.length > 0) {
    lines.push("Things you remember about the user:");
    for (const [key, value] of entries) lines.push(`- ${key}: ${value}`);
  }
  const recent = memory.turns.slice(-6);
  if (recent.length > 0) {
    lines.push("Recent conversation:");
    for (const turn of recent) {
      lines.push(`- ${turn.role === "user" ? "User" : "Nyra"}: ${turn.content.slice(0, 300)}`);
    }
  }
  return lines.join("\n");
}
