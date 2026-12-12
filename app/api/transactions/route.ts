import { NextRequest, NextResponse } from "next/server";
import { getTransactions, findTransaction } from "@/lib/transactionStore";
import { isAdminRequest } from "@/lib/adminAuth";
import { TransactionRecord } from "@/types/product";

export const dynamic = "force-dynamic";

// Hanya field yang dipakai panel admin. costPrice, qrisPayload, vaNumber,
// dan trxuuid tidak pernah dikirim ke client.
function toAdminView(tx: TransactionRecord) {
  return {
    refid: tx.refid,
    productCode: tx.productCode,
    productName: tx.productName,
    operator: tx.operator,
    phoneNumber: tx.phoneNumber,
    totalAmount: tx.totalAmount,
    paymentMethod: tx.paymentMethod,
    status: tx.status,
    statusLabel: tx.statusLabel,
    sn: tx.sn,
    message: tx.message,
    createdAt: tx.createdAt,
    updatedAt: tx.updatedAt,
    expiredAt: tx.expiredAt,
  };
}

export async function GET(req: NextRequest) {
  if (!isAdminRequest(req)) {
    return NextResponse.json(
      { success: false, message: "Login admin diperlukan." },
      { status: 401 }
    );
  }

  const refid = req.nextUrl.searchParams.get("refid");
  if (refid) {
    const tx = findTransaction(refid);
    if (!tx) {
      return NextResponse.json({ success: false, message: "Transaksi tidak ditemukan." }, { status: 404 });
    }
    return NextResponse.json({ success: true, transaction: toAdminView(tx) });
  }

  const list = getTransactions().map(toAdminView);
  return NextResponse.json({ success: true, total: list.length, transactions: list });
}
