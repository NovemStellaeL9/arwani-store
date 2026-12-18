"use client";

import React from "react";
import Link from "next/link";
import { Search } from "lucide-react";

interface HeaderProps {
  totalStock?: number;
  isLive?: boolean;
}

export default function Header({ totalStock, isLive }: HeaderProps) {
  return (
    <header className="bg-[#0a1628] border-b border-white/8 px-4 py-3 flex items-center justify-between sticky top-0 z-30 backdrop-blur-xl">
      {/* Brand */}
      <div className="flex items-center gap-2.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="Logo Arwani Store" width={32} height={32} className="w-8 h-8 rounded-lg flex-shrink-0" />
        <div>
          <span className="text-sm font-black text-white leading-none block">Arwani Store</span>
          <span className="text-[10px] text-slate-400 leading-none">Kuota • 24 Jam</span>
        </div>
      </div>

      {/* Center: live stock badge */}
      <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 bg-emerald-500/10 border border-emerald-500/25 rounded-full">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
        <span className="text-[10px] font-bold text-emerald-400">
          {totalStock && totalStock > 0
            ? `${totalStock} produk${isLive ? " live" : ""}`
            : "Memuat..."}
        </span>
      </div>

      {/* Track link */}
      <Link
        href="/transaksi"
        className="p-2.5 min-h-11 min-w-11 flex items-center justify-center bg-white/5 hover:bg-white/10 border border-white/8 rounded-xl transition-colors"
        title="Lacak Transaksi"
      >
        <Search className="w-4 h-4 text-slate-300" />
      </Link>
    </header>
  );
}
