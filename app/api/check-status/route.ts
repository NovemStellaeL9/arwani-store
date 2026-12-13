import { NextRequest, NextResponse } from "next/server";
import { findTransaction } from "@/lib/transactionStore";

export const dynamic = "force-dynamic";

// Read-only: status dibaca dari store. Endpoint ini tidak pernah memanggil
// provider, apalagi endpoint purchase, sehingga polling aman diulang.
export async function GET(req: NextRequest) {
  const refid = req.nextUrl.searchParams.get("refid");
  if (!refid) {
    return NextResponse.json(
      { success: false, message: "Parameter refid wajib disertakan." },
      { status: 400 }
    );
  }

  const tx = findTransaction(refid);
  if (!tx) {
    return NextResponse.json(
      { success: false, message: `Transaksi ${refid} tidak ditemukan.` },
      { status: 404 }
    );
  }

  return NextResponse.json({
    success: true,
    transaction: {
      refid: tx.refid,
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
    },
  });
}
