import type { NextRequest } from "next/server";

// Behind a proxy (Render), req.nextUrl.origin is the internal address,
// so compare the browser's Origin with the public host instead.
export function isSameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
