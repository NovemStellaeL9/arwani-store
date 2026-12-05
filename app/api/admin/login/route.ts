import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";

export const dynamic = "force-dynamic";

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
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
    return NextResponse.json(
      { success: false, message: "Username atau password salah." },
      { status: 401 }
    );
  }

  return NextResponse.json({ success: true });
}
