import { NextRequest, NextResponse } from "next/server";
import { RUANG_KUOTA_API_KEY, fetchLiveStock } from "@/lib/ruangkuota";
import { getWebhookLogs, getTransactions } from "@/lib/transactionStore";
import { isAdminRequest } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!isAdminRequest(req)) {
    return NextResponse.json(
      { success: false, message: "Login admin diperlukan." },
      { status: 401 }
    );
  }

  try {
    let totalProducts = 0;
    try {
      totalProducts = (await fetchLiveStock()).length;
    } catch {
      totalProducts = 0;
    }

    return NextResponse.json({
      success: true,
      // Potongan kunci provider tidak pernah dikembalikan ke client.
      apiKeyMasked: RUANG_KUOTA_API_KEY ? "•••••••• (terpasang di server)" : "belum diatur",
      userId: "",
      username: "Member Arwani",
      saldo: null,
      totalProducts,
      webhookUrl: "https://arwani-store.vercel.app/",
      webhookEndpoint: "https://arwani-store.vercel.app/api/webhook",
      totalTransactions: getTransactions().length,
      totalWebhooksReceived: getWebhookLogs().length,
      serverTime: new Date().toISOString(),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Gagal memuat informasi akun member.";
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
