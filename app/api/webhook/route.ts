import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import {
  claimTransactionForFulfillment,
  findTransaction,
  releaseFulfillmentClaim,
  updateTransactionStatus,
  logWebhook,
  getWebhookLogs,
} from "@/lib/transactionStore";
import {
  checkPurchaseStatus,
  executePurchase,
  isProviderConfigured,
} from "@/lib/ruangkuota";
import { isAdminRequest } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

/**
 * Webhook pembayaran — model kepercayaan verifikasi-refid.
 *
 * RuangKuota mengirim webhook TANPA signature/apikey sebagai HTTP GET
 * dengan parameter di query string (dokumentasi halaman Integrasi mereka).
 * Endpoint ini menerima GET query params itu, plus POST defensif untuk
 * pengirim lain. Payload webhook TIDAK PERNAH dipercaya: ia hanya pemicu.
 * Sebelum fulfillment,
 * status asli transaksi selalu diverifikasi langsung ke provider memakai
 * API key kita + refid order yang tercatat di store (dokumentasi provider:
 * mengirim ulang refid yang sama = cek status, tanpa order baru dan tanpa
 * potong saldo; refid per-user sehingga pemalsu webhook tidak bisa
 * memalsukan jawaban provider).
 *
 * Lapisan tambahan:
 * - Order harus ada di store, PENDING, belum kedaluwarsa, dan diklaim
 *   atomik (anti-replay) sebelum panggilan provider apa pun.
 * - WEBHOOK_SECRET opsional: bila diset, signature HMAC yang salah/tidak
 *   ada ditolak. Bila tidak diset, webhook tetap diproses lewat verifikasi
 *   refid di atas agar notifikasi provider asli tidak tertolak.
 * - Tanpa RUANG_KUOTA_API_KEY/base URL: fail-closed 503.
 * - Sesi admin (simulator panel) tetap bisa fulfillment manual.
 *
 * Rate limit provider 30 detik antar transaksi: jawaban "harap tunggu"
 * diperlakukan sebagai belum final — klaim dilepas, order tetap PENDING,
 * webhook/cek berikutnya yang menyelesaikan.
 */

const PAID_STATUSES = new Set([
  "paid",
  "settled",
  "settlement",
  "success",
  "sukses",
  "capture",
  "00",
]);
const FAILED_STATUSES = new Set([
  "failed",
  "gagal",
  "expired",
  "cancel",
  "cancelled",
  "canceled",
  "deny",
  "01",
]);

function verifyWebhookSignature(rawBody: string, req: NextRequest): boolean {
  const secret = process.env.WEBHOOK_SECRET || "";
  if (!secret) return false;
  const header =
    req.headers.get("x-webhook-signature") || req.headers.get("x-signature") || "";
  const provided = header.replace(/^sha256=/i, "").trim().toLowerCase();
  if (!provided) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const bufA = Buffer.from(provided);
  const bufB = Buffer.from(expected);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

/** Payload provider tidak terdokumentasi persis: terima JSON, form-encoded,
 * dan field refid di beberapa nama umum, termasuk bersarang di `data`. */
function parseWebhookBody(rawBody: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(rawBody) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // lanjut ke form-encoded
  }
  if (rawBody.includes("=")) {
    const params = new URLSearchParams(rawBody.replace(/^report\?/, ""));
    const obj: Record<string, unknown> = {};
    params.forEach((value, key) => {
      obj[key] = value;
    });
    if (Object.keys(obj).length > 0) return obj;
  }
  return { raw: rawBody.slice(0, 500) };
}

function extractRefid(body: Record<string, unknown>): string | undefined {
  const candidates: unknown[] = [
    body.refid,
    body.ref_id,
    body.order_id,
    body.merchant_ref,
    body.reference,
    body.trx_id,
  ];
  const nested = body.data;
  if (nested && typeof nested === "object" && !Array.isArray(nested)) {
    const d = nested as Record<string, unknown>;
    candidates.push(d.refid, d.ref_id, d.order_id, d.merchant_ref, d.reference);
  }
  for (const c of candidates) {
    if (typeof c === "string" && c.trim()) return c.trim();
    if (typeof c === "number") return String(c);
  }
  return undefined;
}

/** Redaksi nilai yang mirip kredensial sebelum payload masuk log. */
function redactBody(body: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    if (/apikey|api_key|secret|token|password|authorization/i.test(key)) {
      out[key] = "[redacted]";
    } else if (value && typeof value === "object" && !Array.isArray(value)) {
      out[key] = redactBody(value as Record<string, unknown>);
    } else {
      out[key] = value;
    }
  }
  return out;
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  return handleWebhook(req, rawBody, parseWebhookBody(rawBody));
}

/**
 * Webhook provider datang sebagai GET dengan parameter di query string.
 * GET tanpa parameter refid adalah permintaan log dari panel admin dan
 * tetap wajib sesi admin.
 */
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const body: Record<string, unknown> = {};
  params.forEach((value, key) => {
    body[key] = value;
  });
  if (!extractRefid(body)) {
    if (!isAdminRequest(req)) {
      return NextResponse.json(
        { success: false, message: "Login admin diperlukan." },
        { status: 401 }
      );
    }
    const recentLogs = getWebhookLogs();
    return NextResponse.json({
      success: true,
      totalLogs: recentLogs.length,
      recentLogs,
    });
  }
  return handleWebhook(req, params.toString(), body);
}

async function handleWebhook(
  req: NextRequest,
  rawBody: string,
  body: Record<string, unknown>
) {
  try {
    const admin = isAdminRequest(req);

    // HMAC opsional: hanya ditegakkan bila WEBHOOK_SECRET diset. Sesi admin
    // (simulator) tidak memerlukan signature.
    if (!admin && process.env.WEBHOOK_SECRET && !verifyWebhookSignature(rawBody, req)) {
      return NextResponse.json(
        { success: false, message: "Signature webhook tidak valid." },
        { status: 401 }
      );
    }

    // Fail-closed: tanpa kredensial provider, status tidak bisa
    // diverifikasi, jadi webhook non-admin tidak diproses sama sekali.
    if (!admin && !isProviderConfigured()) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Webhook belum aktif. Atur RUANG_KUOTA_API_KEY dan RUANG_KUOTA_BASE_URL di environment server terlebih dahulu.",
        },
        { status: 503 }
      );
    }


    const headersRecord: Record<string, string> = {};
    req.headers.forEach((value, key) => {
      if (["authorization", "cookie", "x-webhook-signature", "x-signature"].includes(key)) {
        headersRecord[key] = "[redacted]";
      } else {
        headersRecord[key] = value;
      }
    });

    logWebhook({
      headers: headersRecord,
      body: redactBody(body),
      status: "RECEIVED",
      message: admin ? "Webhook dari sesi admin" : "Webhook diterima, verifikasi ke provider",
    });

    const refid = extractRefid(body);
    if (!refid) {
      return NextResponse.json(
        {
          success: false,
          message: "Parameter refid / order_id tidak ditemukan dalam payload webhook.",
        },
        { status: 400 }
      );
    }

    // Order harus dikenal store kita; refid sembarang dari payload tidak
    // pernah diteruskan ke provider.
    const transaction = findTransaction(refid);
    if (!transaction) {
      return NextResponse.json(
        {
          success: false,
          message: `Transaksi dengan RefID ${refid} tidak ditemukan.`,
        },
        { status: 404 }
      );
    }

    // Nominal, bila dikirim, harus cocok dengan total order.
    const amountRaw = body.amount ?? body.gross_amount ?? body.total_amount;
    if (amountRaw !== undefined && amountRaw !== null && amountRaw !== "") {
      const amount = Number(String(amountRaw).replace(/[^0-9.]/g, ""));
      if (!Number.isFinite(amount) || Math.round(amount) !== transaction.totalAmount) {
        return NextResponse.json(
          { success: false, message: "Nominal webhook tidak cocok dengan total order." },
          { status: 400 }
        );
      }
    }

    // Status di payload hanya dipercaya dari sesi admin (simulator).
    // Dari luar, status payload diabaikan sepenuhnya: yang menentukan
    // adalah jawaban provider pada verifikasi refid di bawah.
    if (admin) {
      const statusRaw = body.transaction_status ?? body.status ?? body.payment_status;
      if (statusRaw !== undefined && statusRaw !== null && statusRaw !== "") {
        const status = String(statusRaw).trim().toLowerCase();
        if (FAILED_STATUSES.has(status)) {
          updateTransactionStatus(refid, "FAILED", "Pembayaran Gagal");
          return NextResponse.json({
            success: true,
            message: "Status pembayaran gagal dicatat, tidak ada fulfillment.",
            refid,
            status: "FAILED",
          });
        }
        if (!PAID_STATUSES.has(status)) {
          return NextResponse.json({
            success: true,
            message: "Status pembayaran belum lunas, webhook diabaikan.",
            refid,
            status: transaction.status,
          });
        }
      }
    }

    // Klaim atomik: hanya order PENDING belum kedaluwarsa, hanya sekali.
    const claim = claimTransactionForFulfillment(refid);
    if (!claim.claimed) {
      return NextResponse.json({
        success: true,
        message: "Webhook duplikat atau order tidak lagi PENDING, tidak ada fulfillment ulang.",
        refid,
        status: claim.transaction?.status,
      });
    }

    try {
      // Admin = fulfillment manual tepercaya. Non-admin = verifikasi status
      // asli ke provider via refid order kita sendiri.
      const result = admin
        ? await executePurchase({
            productcode: transaction.productCode,
            phonenumber: transaction.phoneNumber,
            refid: transaction.refid,
          })
        : await checkPurchaseStatus({
            productcode: transaction.productCode,
            phonenumber: transaction.phoneNumber,
            refid: transaction.refid,
          });

      const messageLower = (result.message || "").toLowerCase();

      if (result.status === "00") {
        updateTransactionStatus(
          refid,
          "SUCCESS",
          "Kuota Berhasil Dikirim",
          result.trxuuid || result.refid,
          result.message || "Paket data berhasil masuk ke nomor tujuan."
        );
        return NextResponse.json({
          success: true,
          message: admin
            ? "Fulfillment manual berhasil."
            : "Status terverifikasi provider, fulfillment selesai.",
          refid,
          status: "SUCCESS",
        });
      }

      if (result.status === "02" && !messageLower.includes("diproses")) {
        // Gagal final dari provider (termasuk refund otomatis di sisi mereka).
        updateTransactionStatus(
          refid,
          "FAILED",
          "Gagal dari Provider",
          result.trxuuid || undefined,
          result.message || "Provider menolak transaksi. Saldo Anda aman."
        );
        return NextResponse.json({
          success: true,
          message: "Provider menyatakan transaksi gagal.",
          refid,
          status: "FAILED",
        });
      }

      // Belum final: masih diproses, rate limit 30 detik, atau validasi
      // yang belum jelas. Lepas klaim agar order tetap PENDING dan bisa
      // diverifikasi lagi pada webhook/cek berikutnya.
      releaseFulfillmentClaim(refid);
      return NextResponse.json(
        {
          success: true,
          message:
            "Status provider belum final, order tetap PENDING untuk verifikasi berikutnya.",
          refid,
          status: "PENDING",
        },
        { status: 202 }
      );
    } catch (providerError: unknown) {
      console.error("Provider verification error:", providerError);
      if (admin) {
        updateTransactionStatus(
          refid,
          "PROCESSING",
          "Menunggu Retry Provider",
          undefined,
          "Pembayaran lunas, sistem sedang mengantre pengiriman kuota."
        );
        return NextResponse.json({
          success: true,
          message: "Pembayaran terverifikasi, namun provider sedang delay.",
          refid,
          status: "PROCESSING",
        });
      }
      // Verifikasi gagal karena jaringan/timeout: jangan putuskan apa pun.
      releaseFulfillmentClaim(refid);
      return NextResponse.json(
        {
          success: false,
          message: "Verifikasi ke provider gagal, order tetap PENDING.",
          refid,
          status: "PENDING",
        },
        { status: 502 }
      );
    }
  } catch (error: unknown) {
    console.error("API /api/webhook error:", error);
    const message = error instanceof Error ? error.message : "Terjadi kesalahan internal webhook";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

