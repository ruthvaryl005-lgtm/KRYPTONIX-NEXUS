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

function cleanPreview(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const cleaned = raw
    .replace(/\\n/g, " ")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.length > 110 ? `${cleaned.slice(0, 107)}...` : cleaned;
}

export async function GET() {
  if (process.env.NODE_ENV === 'production') return NextResponse.json({ error: 'Temporarily unavailable pending tenant isolation.' }, { status: 503 });
  const { response: authError } = await requireUser();
  if (authError) return authError;

  let client;
  try {
    client = await pool.connect();
    const res = await client.query(
      `
      SELECT
        t."id",
        t."title",
        t."createdAt",
        t."updatedAt",
        (
          SELECT m."content"
          FROM "ChatMessage" m
          WHERE m."threadId" = t."id"
          ORDER BY m."id" DESC
          LIMIT 1
        ) AS "rawSubtitle"
      FROM "ChatThread" t
      WHERE COALESCE(t."title", '') <> 'Quick persistence check'
        AND t."title" NOT ILIKE 'copilot:%'
      ORDER BY t."updatedAt" DESC, t."id" DESC
      LIMIT 50
      `
    );

    const threads = res.rows.map((row) => ({
      id: row.id,
      title: row.title,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      subtitle: cleanPreview(row.rawSubtitle),
    }));

    return NextResponse.json({ threads });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to load chats" },
      { status: 500 }
    );
  } finally {
    client?.release();
  }
}

export async function POST(req: NextRequest) {
  if (process.env.NODE_ENV === 'production') return NextResponse.json({ error: 'Temporarily unavailable pending tenant isolation.' }, { status: 503 });
  const { response: authError } = await requireUser();
  if (authError) return authError;

  let client;
  try {
    const body = await req.json().catch(() => ({}));
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    if (!title) {
      return NextResponse.json({ error: "Title is required" }, { status: 400 });
    }

    const userId =
      typeof body?.userId === "number" && Number.isInteger(body.userId)
        ? body.userId
        : null;

    client = await pool.connect();
    const res = await client.query(
      `
      INSERT INTO "ChatThread" ("title", "userId", "createdAt", "updatedAt")
      VALUES ($1, $2, NOW(), NOW())
      RETURNING "id", "title", "createdAt", "updatedAt"
      `,
      [title, userId]
    );

    return NextResponse.json({ thread: res.rows[0] }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to create chat" },
      { status: 500 }
    );
  } finally {
    client?.release();
  }
}
