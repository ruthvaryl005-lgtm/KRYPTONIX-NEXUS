import { requireUser } from "@/lib/auth/require-user";
import { NextRequest, NextResponse } from "next/server";
import { Pool } from "pg";

const globalForPg = globalThis as unknown as { __nexusPgPool?: Pool };
const pool =
  globalForPg.__nexusPgPool ??
  new Pool({ connectionString: process.env.DATABASE_URL });
if (!globalForPg.__nexusPgPool) {
  globalForPg.__nexusPgPool = pool;
}

function parseId(raw: string): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { response: authError } = await requireUser();
  if (authError) return authError;

  let client;
  try {
    const { id: rawId } = await context.params;
    const threadId = parseId(rawId);
    if (!threadId) {
      return NextResponse.json({ error: "Invalid thread id" }, { status: 400 });
    }

    client = await pool.connect();
    const threadRes = await client.query(
      'SELECT "id", "title" FROM "ChatThread" WHERE "id" = $1',
      [threadId]
    );
    if (threadRes.rowCount === 0) {
      return NextResponse.json({ error: "Thread not found" }, { status: 404 });
    }

    const msgRes = await client.query(
      `
      SELECT "id", "threadId", "role", "content", "media_url", "media_type", "createdAt"
      FROM "ChatMessage"
      WHERE "threadId" = $1
      ORDER BY "id" ASC
      `,
      [threadId]
    );

    const messages = msgRes.rows.map((row) => ({
      id: row.id,
      threadId: row.threadId,
      sender: row.role === "user" ? "You" : "Member",
      role: row.role === "user" ? "self" : "member",
      body: row.content,
      mediaUrl: row.media_url ?? null,
      mediaType: row.media_type ?? null,
      createdAt: row.createdAt,
      status: "sent" as const,
    }));

    return NextResponse.json({ thread: threadRes.rows[0], messages });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load messages" },
      { status: 500 }
    );
  } finally {
    client?.release();
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { response: authError } = await requireUser();
  if (authError) return authError;

  let client;
  try {
    const { id: rawId } = await context.params;
    const threadId = parseId(rawId);
    if (!threadId) {
      return NextResponse.json({ error: "Invalid thread id" }, { status: 400 });
    }

    const payload = await req.json().catch(() => ({}));
    const rawText =
      typeof payload?.body === "string"
        ? payload.body.trim()
        : typeof payload?.content === "string"
          ? payload.content.trim()
          : "";
    const mediaUrl =
      typeof payload?.mediaUrl === "string" && payload.mediaUrl.trim()
        ? payload.mediaUrl.trim()
        : typeof payload?.media_url === "string" && payload.media_url.trim()
          ? payload.media_url.trim()
          : null;
    const mediaType =
      typeof payload?.mediaType === "string" && payload.mediaType.trim()
        ? payload.mediaType.trim()
        : typeof payload?.media_type === "string" && payload.media_type.trim()
          ? payload.media_type.trim()
          : null;

    if (!rawText && !mediaUrl) {
      return NextResponse.json(
        { error: "Message body is required" },
        { status: 400 }
      );
    }
    const text = rawText;

    const role = payload?.role === "member" ? "assistant" : "user";
    const sender =
      typeof payload?.sender === "string" && payload.sender.trim()
        ? payload.sender.trim()
        : role === "user"
          ? "You"
          : "Member";

    client = await pool.connect();
    await client.query("BEGIN");

    const threadRes = await client.query(
      'SELECT "id" FROM "ChatThread" WHERE "id" = $1',
      [threadId]
    );
    if (threadRes.rowCount === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Thread not found" }, { status: 404 });
    }

    const mediaUrl =
      typeof payload?.mediaUrl === "string" && payload.mediaUrl.trim()
        ? payload.mediaUrl.trim()
        : typeof payload?.media_url === "string" && payload.media_url.trim()
          ? payload.media_url.trim()
          : null;
    const mediaType =
      typeof payload?.mediaType === "string" && payload.mediaType.trim()
        ? payload.mediaType.trim()
        : typeof payload?.media_type === "string" && payload.media_type.trim()
          ? payload.media_type.trim()
          : null;

    const insertRes = await client.query(
      `
      INSERT INTO "ChatMessage" ("threadId", "role", "content", "media_url", "media_type", "createdAt")
      VALUES ($1, $2, $3, $4, $5, NOW())
      RETURNING "id", "threadId", "role", "content", "media_url", "media_type", "createdAt"
      `,
      [threadId, role, text, mediaUrl, mediaType]
    );

    await client.query(
      'UPDATE "ChatThread" SET "updatedAt" = NOW() WHERE "id" = $1',
      [threadId]
    );

    await client.query("COMMIT");

    const row = insertRes.rows[0];
    return NextResponse.json(
      {
        message: {
          id: row.id,
          threadId: row.threadId,
          sender,
          role: row.role === "user" ? "self" : "member",
          body: row.content,
          mediaUrl: row.media_url ?? null,
          mediaType: row.media_type ?? null,
          createdAt: row.createdAt,
          status: "sent" as const,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    try {
      await client?.query("ROLLBACK");
    } catch {
      // ignore rollback failure
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save message" },
      { status: 500 }
    );
  } finally {
    client?.release();
  }
}
