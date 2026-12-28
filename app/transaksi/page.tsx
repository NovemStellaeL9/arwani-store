"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { formatRupiah, getWaLink } from "@/utils/helpers";
import { TransactionRecord } from "@/types/product";
import {
  Search,
  ArrowLeft,
  CheckCircle2,
  Clock,
  AlertCircle,
  Copy,
  Check,
  ExternalLink,
  Loader2,
  RefreshCw,
} from "lucide-react";

function TransaksiContent() {
  const searchParams = useSearchParams();
  const [searchRef, setSearchRef] = useState("");
  const [checkLoading, setCheckLoading] = useState(false);
  const [activeCheckResult, setActiveCheckResult] = useState<TransactionRecord | null>(null);
  const [checkError, setCheckError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const queryRef = searchParams.get("refid");
    if (queryRef) {
      setSearchRef(queryRef);
      handleCheck(queryRef);
    }
  }, [searchParams]);

  const handleCheck = async (refToSearch: string) => {
    const cleanRef = refToSearch.trim();
    if (!cleanRef) {
      setCheckError("Silakan masukkan ID Referensi pesanan.");
      return;
    }

    setCheckLoading(true);
    setCheckError("");
    setActiveCheckResult(null);

    try {
      const res = await fetch(`/api/check-status?refid=${encodeURIComponent(cleanRef)}`);
      const json = await res.json();

      if (json.success && json.transaction) {
        setActiveCheckResult(json.transaction);
      } else {
        setCheckError(json.message || "Pesanan dengan ID referensi tersebut tidak ditemukan.");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Koneksi terputus saat memeriksa status.";
      setCheckError(msg);
    } finally {
      setCheckLoading(false);
    }
  };

  const handleCopy = (text: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F0] px-5 py-6 text-[#17352B] space-y-6">
      {/* Top Header */}
      <div className="flex items-center gap-3">
        <Link
          href="/"
          className="p-2 bg-[#F3EDE0] hover:bg-[#F3EDE0] border border-[#DDD5C4] rounded-xl transition-colors text-[#4A5A52] hover:text-[#9C4A24]"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-base font-black tracking-wide">Lacak Pesanan Kuota</h1>
          <p className="text-[11px] text-[#5C6B62]">
            Periksa status real-time pembayaran &amp; injeksi paket
          </p>
        </div>
      </div>

      {/* Search Box */}
      <div className="bg-white p-4 rounded-3xl border border-[#DDD5C4] shadow-xl space-y-3">
        <label
          htmlFor="ref-search"
          className="text-xs font-bold text-[#4A5A52] uppercase tracking-wider block"
        >
          ID Referensi Transaksi
        </label>
        <div className="flex gap-2">
          <input
            id="ref-search"
            type="text"
            value={searchRef}
            onChange={(e) => setSearchRef(e.target.value)}
            placeholder="Contoh: ARW-261109-12345"
            className="flex-1 bg-[#F3EDE0] border border-[#DDD5C4] focus:border-[#B85C33] px-4 py-3 rounded-2xl text-[#17352B] font-mono text-xs uppercase tracking-wider outline-none"
          />
          <button
            onClick={() => handleCheck(searchRef)}
            disabled={checkLoading}
            className="px-4 py-3 bg-[#17352B] hover:bg-[#9C4A24] active:scale-95 text-[#FAF7F0] rounded-2xl text-xs font-bold flex items-center gap-1.5 shadow-md shadow-black/10 transition-all disabled:opacity-50"
          >
            {checkLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Search className="w-4 h-4" />
            )}
            <span>Cari</span>
          </button>
        </div>

        {checkError && (
          <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-xs text-red-600 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{checkError}</span>
          </div>
        )}
      </div>

      {/* Result Card */}
      {activeCheckResult && (
        <div className="bg-white p-5 rounded-3xl border border-[#DDD5C4] shadow-2xl space-y-4 animate-fadeIn">
          <div className="flex items-center justify-between pb-3 border-b border-[#DDD5C4]">
            <div>
              <span className="text-[10px] text-[#5C6B62] block">ID Referensi</span>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-sm font-bold text-[#17352B]">
                  {activeCheckResult.refid}
                </span>
                <button
                  onClick={() => handleCopy(activeCheckResult.refid)}
                  className="p-1 text-[#5C6B62] hover:text-[#9C4A24]"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Status Badge */}
            <span
              className={`px-3 py-1 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 border ${
                activeCheckResult.status === "SUCCESS"
                  ? "bg-emerald-500/20 text-emerald-800 border-emerald-500/30"
                  : activeCheckResult.status === "PENDING"
                  ? "bg-amber-500/20 text-[#9C4A24] border-amber-500/30"
                  : activeCheckResult.status === "PROCESSING" || activeCheckResult.status === "PAID"
                  ? "bg-[#B85C33]/15 text-[#9C4A24] border-[#B85C33]/40"
                  : "bg-red-500/20 text-red-700 border-red-500/30"
              }`}
            >
              {activeCheckResult.status === "SUCCESS" ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : activeCheckResult.status === "PENDING" ? (
                <Clock className="w-3.5 h-3.5" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              )}
              {activeCheckResult.statusLabel || activeCheckResult.status}
            </span>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between">
              <span className="text-[#5C6B62]">Nomor Tujuan:</span>
              <span className="font-mono font-bold text-[#17352B]">
                {activeCheckResult.phoneNumber}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5C6B62]">Paket Kuota:</span>
              <span className="font-bold text-[#17352B] text-right max-w-[60%]">
                {activeCheckResult.productName}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5C6B62]">Metode Pembayaran:</span>
              <span className="font-mono font-bold text-[#9C4A24]">
                {activeCheckResult.paymentMethod}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5C6B62]">Total Pembayaran:</span>
              <span className="font-mono font-black text-emerald-700">
                {formatRupiah(activeCheckResult.totalAmount)}
              </span>
            </div>
            {activeCheckResult.sn && (
              <div className="flex justify-between pt-2 border-t border-[#DDD5C4]">
                <span className="text-[#5C6B62]">Serial Number (SN):</span>
                <span className="font-mono text-[#9C4A24] font-bold">
                  {activeCheckResult.sn}
                </span>
              </div>
            )}
            <div className="pt-2 border-t border-[#DDD5C4]">
              <span className="text-[10px] text-[#5C6B62] block mb-0.5">Catatan Sistem:</span>
              <p className="text-[11px] text-[#4A5A52] leading-relaxed bg-[#F3EDE0] p-2.5 rounded-xl border border-[#DDD5C4]">
                {activeCheckResult.message || "Transaksi tercatat di sistem."}
              </p>
            </div>
          </div>

          <div className="pt-2">
            <a
              href={getWaLink(
                activeCheckResult.productName,
                activeCheckResult.totalAmount,
                activeCheckResult.phoneNumber,
                activeCheckResult.refid
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 bg-[#25D366] hover:bg-[#20ba5a] text-[#FAF7F0] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Bantuan CS WhatsApp</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TransaksiPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF7F0] flex items-center justify-center text-[#17352B]">
          <Loader2 className="w-6 h-6 animate-spin text-[#9C4A24]" />
        </div>
      }
    >
      <TransaksiContent />
    </Suspense>
  );
}
