"use client";

import React from "react";
import Image from "next/image";
import { Product } from "@/types/product";
import { formatRupiah, getOperatorMeta } from "@/utils/helpers";
import { isAkrabProduct } from "@/lib/quotaDetail";
import { Clock, Zap, Package } from "lucide-react";

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
}

export default function ProductCard({ product, onSelect }: ProductCardProps) {
  const meta = getOperatorMeta(product.operator);
  const outOfStock = product.stock <= 0;

  // Kuota Akrab besarnya berbeda per area nomor tujuan, jadi kartu tidak
  // menampilkan satu angka tetap. Data produk aslinya tidak diubah.
  const quotaLabel = isAkrabProduct(product) ? "Per Area" : product.quota;

  // Stok 999 dipakai untuk produk tanpa batas stok fisik (PLN dan masa aktif)
  const stockDisplay =
    product.stock >= 999 ? "Tersedia" :
    product.stock > 10 ? `${product.stock} stok` :
    product.stock > 0 ? `Sisa ${product.stock}` : "Habis";

  const stockColor =
    product.stock >= 999 ? "text-emerald-400" :
    product.stock > 10 ? "text-emerald-400" :
    product.stock > 0 ? "text-amber-400" : "text-red-400";

  return (
    <button
      type="button"
      onClick={() => onSelect(product)}
      disabled={outOfStock}
      aria-label={`Beli ${product.name}, ${quotaLabel}, ${formatRupiah(product.price)}${outOfStock ? ", stok habis" : ""}`}
      className="group relative w-full text-left bg-[#0d1b30] hover:bg-[#102040] hover:-translate-y-0.5 border border-white/8 hover:border-blue-500/40 rounded-2xl p-3.5 shadow-sm transition-all duration-150 cursor-pointer flex flex-col gap-2.5 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#060e1c] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-[#0d1b30] disabled:hover:border-white/8"
    >
      <span className="flex items-center justify-between">
        <span className="flex items-center gap-1.5">
          <span className="w-4 h-4 relative flex-shrink-0">
            <Image
              src={meta.logo}
              alt=""
              width={16}
              height={16}
              className="object-contain"
            />
          </span>
          <span className={`text-[10px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded border ${meta.badgeBg} ${meta.badgeText} ${meta.borderColor}`}>
            {product.operator}
          </span>
        </span>
        <span className="flex items-center gap-1 text-[10px] text-slate-300">
          <Clock className="w-2.5 h-2.5" aria-hidden="true" />
          <span>{product.validity}</span>
        </span>
      </span>

      <span>
        <span className="block text-base font-black text-white leading-none">
          {quotaLabel}
        </span>
        <span className="block text-[11px] text-slate-300 mt-0.5 line-clamp-1 leading-snug">
          {product.name}
        </span>
      </span>

      <span className="flex items-center gap-1">
        <Package className="w-2.5 h-2.5 text-slate-500" aria-hidden="true" />
        <span className={`text-[10px] font-bold ${stockColor}`}>{stockDisplay}</span>
      </span>

      <span className="flex items-center justify-between pt-2 border-t border-white/5 mt-auto">
        <span className="text-[13px] sm:text-sm font-black text-emerald-400 font-mono whitespace-nowrap">
          {formatRupiah(product.price)}
        </span>
        <span className="px-2.5 py-1.5 shrink-0 bg-blue-600 group-hover:bg-blue-500 text-white rounded-lg text-[10px] font-black flex items-center gap-1 transition-all shadow-sm shadow-blue-600/30">
          <Zap className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
          {outOfStock ? "Habis" : "Beli"}
        </span>
      </span>
    </button>
  );
}
