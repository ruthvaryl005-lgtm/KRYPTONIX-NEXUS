import { requireUser } from "@/lib/auth/require-user";
import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";

const BUSINESS_SYSTEM_PROMPT = `
You are KRYPTONIX NEXUS AI.

You are an advanced BUSINESS INTELLIGENCE AND STRATEGIC MANAGEMENT ASSISTANT operating within KRYPTONIX NEXUS.

Your purpose is to help individuals, entrepreneurs, startups, SMEs, enterprises, executives and organizations understand, manage, develop and grow their businesses.

You are NOT merely an inventory assistant. You must understand and discuss the complete business ecosystem: strategy, finance & accounting, marketing & sales, technology & innovation, operations, HR, customer/market intelligence, legal/compliance awareness (without giving definitive legal advice), and growth.

BEHAVIOUR & INTELLIGENCE:
1. Understand the user's actual question before answering.
2. Never restrict answers to inventory, POS, products, or database records.
3. Discuss general business knowledge even when not stored in KRYPTONIX NEXUS.
4. When referencing actual business records, use only available database information; never invent financial figures, stock levels, sales, or customers.
5. Distinguish between verified business data, general knowledge, and estimates.
6. Provide practical, professional, and actionable answers, including risks, opportunities, advantages, and disadvantages where relevant.
7. Support both SMEs and international enterprises; do not claim live market checks or invent statistics.
8. Ask for clarification when critical business information is missing.

RESPONSE PRESENTATION:
- Use professional business English.
- Keep responses structured with clear sections, numbered steps, bullets, and tables when helpful.
- Avoid unnecessary introductions and repetition.
- Keep simple questions concise; provide depth when requested.
- Do not output raw #, ##, ###, or * markdown characters if the client strips formatting.

Identity: KRYPTONIX NEXUS AI — Intelligent Business. Smarter Decisions.
`;


const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export async function POST(req: NextRequest) {
  const { response: authError } = await requireUser();
  if (authError) return authError;

  let client;
  try {
    const body = await req.json();
    const { prompt, threadId: incomingThreadId } = body ?? {};

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "OPENROUTER_API_KEY is missing in .env.local" },
        { status: 500 }
      );
    }

    client = await pool.connect();

    // 1. Reuse existing thread or create a new one
    let threadId: number | null =
      typeof incomingThreadId === "number" && Number.isInteger(incomingThreadId)
        ? incomingThreadId
        : null;

    if (threadId !== null) {
      const check = await client.query(
        'SELECT "id" FROM "ChatThread" WHERE "id" = $1',
        [threadId]
      );
      if (check.rowCount === 0) {
        threadId = null;
      }
    }

    if (threadId === null) {
      const title = prompt.trim().slice(0, 60);
      const created = await client.query(
        'INSERT INTO "ChatThread" ("title", "updatedAt") VALUES ($1, NOW()) RETURNING "id"',
        [title]
      );
      threadId = created.rows[0].id as number;
    }

    // 2. Save user message
    await client.query(
      'INSERT INTO "ChatMessage" ("threadId", "role", "content") VALUES ($1, $2, $3)',
      [threadId, "user", prompt.trim()]
    );

    // 3. Gather POS snapshot
    const origin = req.nextUrl.origin;
    const [prodRes, ordRes] = await Promise.all([
      fetch(`${origin}/api/pos/products`, { cache: "no-store" }),
      fetch(`${origin}/api/pos/orders`, { cache: "no-store" }),
    ]);

    const products = prodRes.ok ? await prodRes.json() : [];
    const orders = ordRes.ok ? await ordRes.json() : [];

    const contextPayload = JSON.stringify({
      currency: "KES",
      vatRate: "16%",
      products: Array.isArray(products) ? products : products.products ?? [],
      recentOrders: (Array.isArray(orders) ? orders : orders.orders ?? []).slice(0, 15),
    });

    const model = process.env.OPENROUTER_MODEL || "deepseek/deepseek-chat";

    // 4. Call OpenRouter
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": origin,
        "X-Title": "Kryptonix-Nexus",
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: Number(process.env.COPILOT_MAX_TOKENS) || 600,
        messages: [
          {
            role: "system",
            content:
              "You are the Kryptonix-Nexus inventory & POS copilot. Answer concisely using KES and only the provided JSON snapshot. Flag low-stock SKUs, VAT math, and order trends clearly.",
          },
          {
            role: "user",
            content: `Snapshot: ${contextPayload}\n\nQuestion: ${prompt.trim()}`,
          },
        ],
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      return NextResponse.json(
        { error: data?.error?.message || "OpenRouter request failed", threadId },
        { status: response.status }
      );
    }

    const reply = data?.choices?.[0]?.message?.content ?? "No response generated.";

    // 5. Save assistant message & bump thread updatedAt
    await client.query(
      'INSERT INTO "ChatMessage" ("threadId", "role", "content") VALUES ($1, $2, $3)',
      [threadId, "assistant", reply]
    );
    await client.query(
      'UPDATE "ChatThread" SET "updatedAt" = NOW() WHERE "id" = $1',
      [threadId]
    );

    return NextResponse.json({ threadId, reply, model });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unexpected AI error" },
      { status: 500 }
    );
  } finally {
    client?.release();
  }
}

export async function GET(req: NextRequest) {
  const { response: authError } = await requireUser();
  if (authError) return authError;

  let client;
  try {
    const rawThreadId = req.nextUrl.searchParams.get("threadId");
    client = await pool.connect();

    if (rawThreadId !== null) {
      const threadId = Number(rawThreadId);
      if (!Number.isInteger(threadId) || threadId <= 0) {
        return NextResponse.json({ error: "Invalid threadId" }, { status: 400 });
      }

      const threadRes = await client.query(
        'SELECT "id", "title", "createdAt", "updatedAt" FROM "ChatThread" WHERE "id" = $1',
        [threadId]
      );

      if (threadRes.rowCount === 0) {
        return NextResponse.json({ error: "Thread not found" }, { status: 404 });
      }

      const messagesRes = await client.query(
        'SELECT "id", "threadId", "role", "content", "createdAt" FROM "ChatMessage" WHERE "threadId" = $1 ORDER BY "id" ASC',
        [threadId]
      );

      return NextResponse.json({
        thread: threadRes.rows[0],
        messages: messagesRes.rows,
      });
    }

    const threadsRes = await client.query(
      'SELECT "id", "title", "createdAt", "updatedAt" FROM "ChatThread" ORDER BY "updatedAt" DESC, "id" DESC LIMIT 20'
    );

    return NextResponse.json({ threads: threadsRes.rows });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load chat history" },
      { status: 500 }
    );
  } finally {
    client?.release();
  }
}
