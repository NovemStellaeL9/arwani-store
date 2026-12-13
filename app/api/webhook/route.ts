import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import {
  claimTransactionForFulfillment,
  findTransaction,
  updateTransactionStatus,
  logWebhook,
  getWebhookLogs,
} from "@/lib/transactionStore";
import { executePurchase } from "@/lib/ruangkuota";
import { isAdminRequest } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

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

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();

    // Fail-closed: webhook hanya diterima dengan signature HMAC yang sah,
    // atau dari admin yang login (simulator panel admin). Tanpa
    // WEBHOOK_SECRET terkonfigurasi, webhook gateway ditolak.
    const admin = isAdminRequest(req);
    const signed = verifyWebhookSignature(rawBody, req);
    if (!admin && !signed) {
      if (!process.env.WEBHOOK_SECRET) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Webhook belum aktif. Atur WEBHOOK_SECRET di environment server terlebih dahulu.",
          },
          { status: 503 }
        );
      }
      return NextResponse.json(
        { success: false, message: "Signature webhook tidak valid." },
        { status: 401 }
      );
    }

    let body: Record<string, unknown> = {};
    try {
      body = JSON.parse(rawBody);
    } catch {
      body = { raw: rawBody };
    }

    const headersRecord: Record<string, string> = {};
    req.headers.forEach((value, key) => {
      // Jangan simpan header sensitif ke log.
      if (["authorization", "cookie", "x-webhook-signature", "x-signature"].includes(key)) {
        headersRecord[key] = "[redacted]";
      } else {
        headersRecord[key] = value;
      }
    });

    logWebhook({
      headers: headersRecord,
      body,
      status: "RECEIVED",
      message: admin ? "Webhook dari sesi admin" : "Webhook pembayaran diterima",
    });

    const refid =
      (body.refid as string) ||
      (body.order_id as string) ||
      (body.merchant_ref as string) ||
      (body.reference as string);

    if (!refid) {
      return NextResponse.json(
        {
          success: false,
          message: "Parameter refid / order_id tidak ditemukan dalam payload webhook.",
        },
        { status: 400 }
      );
    }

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

    // Nominal, bila dikirim gateway, harus cocok dengan total order.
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

    // Status pembayaran, bila dikirim, harus status lunas yang sah.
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

    // Klaim atomik: hanya order PENDING belum kedaluwarsa yang difulfill,
    // dan hanya sekali. Replay mengembalikan status yang sudah ada.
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
      const purchaseResult = await executePurchase({
        productcode: transaction.productCode,
        phonenumber: transaction.phoneNumber,
        refid: transaction.refid,
      });

      let finalStatus = "FAILED";
      if (purchaseResult.status === "00") {
        finalStatus = "SUCCESS";
        updateTransactionStatus(
          refid,
          "SUCCESS",
          "Kuota Berhasil Dikirim",
          purchaseResult.trxuuid || purchaseResult.refid,
          purchaseResult.message || "Paket data berhasil masuk ke nomor tujuan."
        );
      } else if (purchaseResult.status === "02") {
        finalStatus = "PROCESSING";
        updateTransactionStatus(
          refid,
          "PROCESSING",
          "Sedang Diproses Provider",
          purchaseResult.trxuuid,
          purchaseResult.message || "Permintaan sedang diproses dalam antrean server provider."
        );
      } else {
        updateTransactionStatus(
          refid,
          "FAILED",
          "Gagal dari Provider",
          undefined,
          purchaseResult.message || "Provider menolak transaksi. Saldo Anda aman."
        );
      }

      return NextResponse.json({
        success: true,
        message: "Webhook berhasil diproses.",
        refid,
        status: finalStatus,
      });
    } catch (providerError: unknown) {
      console.error("Provider injection error:", providerError);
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
  } catch (error: unknown) {
    console.error("API /api/webhook error:", error);
    const message = error instanceof Error ? error.message : "Terjadi kesalahan internal webhook";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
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
