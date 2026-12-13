import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import {
  ADMIN_SESSION_COOKIE,
  adminSessionCookieOptions,
  createAdminSessionToken,
} from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

// Rate limit login per IP (in-memory, cukup untuk satu instance serverless
// hangat): 5 kegagalan dalam 15 menit mengunci percobaan berikutnya.
const attempts = new Map<string, { failures: number; lockedUntil: number }>();
const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60 * 1000;

function clientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  return (forwarded ? forwarded.split(",")[0].trim() : "") || "unknown";
}

export async function POST(req: NextRequest) {
  const adminPassword = process.env.ADMIN_PASSWORD || "";
  const adminUsername = process.env.ADMIN_USERNAME || "admin";

  if (!adminPassword) {
    return NextResponse.json(
      {
        success: false,
        message:
          "Login admin belum aktif. Atur ADMIN_PASSWORD di environment server terlebih dahulu.",
      },
      { status: 503 }
    );
  }

  const ip = clientIp(req);
  const record = attempts.get(ip);
  if (record && record.lockedUntil > Date.now()) {
    return NextResponse.json(
      {
        success: false,
        message: "Terlalu banyak percobaan login. Coba lagi nanti.",
      },
      { status: 429 }
    );
  }

  let body: { username?: string; password?: string } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, message: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  const usernameOk = safeEqual(String(body.username || ""), adminUsername);
  const passwordOk = safeEqual(String(body.password || ""), adminPassword);

  if (!usernameOk || !passwordOk) {
    const failures = (record?.failures || 0) + 1;
    attempts.set(ip, {
      failures,
      lockedUntil: failures >= MAX_FAILURES ? Date.now() + LOCK_MS : 0,
    });
    return NextResponse.json(
      { success: false, message: "Username atau password salah." },
      { status: 401 }
    );
  }

  attempts.delete(ip);
  const token = createAdminSessionToken();
  if (!token) {
    return NextResponse.json(
      { success: false, message: "Sesi admin tidak dapat dibuat." },
      { status: 503 }
    );
  }

  const res = NextResponse.json({ success: true });
  res.cookies.set(ADMIN_SESSION_COOKIE, token, adminSessionCookieOptions());
  return res;
}
