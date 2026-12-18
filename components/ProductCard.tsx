"use client";

import React from "react";
import Image from "next/image";
import { Product } from "@/types/product";
import { formatRupiah, getOperatorMeta } from "@/utils/helpers";
import {
  isAkrabProduct,
  getAkrabVariantName,
  getAkrabQuotaSummary,
  getAkrabQuotaForArea,
  AkrabArea,
} from "@/lib/quotaDetail";
import { Clock, Zap, Package, Flame, ChevronDown, ChevronUp } from "lucide-react";

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
  // Area nomor tujuan pilihan pengunjung; bila terisi, kartu Akrab
  // menampilkan kuota lokal persis untuk area itu, bukan rentang per area.
  akrabArea?: AkrabArea | null;
  // Rincian kuota Akrab hanya tampil saat memang dicari: pencarian aktif
  // atau kabupaten/area sudah dipilih. Di luar itu kartu ringkas dan
  // rincian baru muncul bila kartunya diklik (expand).
  showQuotaDetail?: boolean;
}

export default function ProductCard({ product, onSelect, akrabArea, showQuotaDetail }: ProductCardProps) {
  const [expanded, setExpanded] = React.useState(false);
  const meta = getOperatorMeta(product.operator);
  const outOfStock = product.stock <= 0;

  // Paket Akrab adalah yang terlaris: judul kartu menonjolkan seri/jenisnya
  // dulu (Akrab V5, Akrab Jumbo, dst), rincian kuota di bawahnya. Kuota
  // lokalnya berbeda per area nomor tujuan, jadi yang ditampilkan rentang
  // per area dari data terverifikasi, bukan satu angka tetap.
  const isAkrab = isAkrabProduct(product);
  const akrabVariant = isAkrab ? getAkrabVariantName(product) : undefined;
  const akrabQuota = isAkrab ? getAkrabQuotaSummary(product) : undefined;
  const areaQuota =
    isAkrab && akrabArea ? getAkrabQuotaForArea(product, akrabArea) : undefined;
  const quotaLabel = isAkrab ? "Per Area" : product.quota;
  const cardTitle = isAkrab
    ? `Akrab${akrabVariant ? ` ${akrabVariant}` : ""}`
    : quotaLabel;
  const detailVisible = isAkrab && (showQuotaDetail || expanded);
  const quotaLines = isAkrab
    ? [
        areaQuota?.localQuota
          ? `Lokal ${areaQuota.localQuota}`
          : akrabQuota?.localRange
            ? `Lokal ${akrabQuota.localRange} per area`
            : "Kuota lokal per area",
        ...((areaQuota?.sharedQuota ?? akrabQuota?.sharedQuota)
          ? [`Kuota bersama ${areaQuota?.sharedQuota ?? akrabQuota?.sharedQuota}`]
          : []),
      ]
    : [product.name];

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
    <div
      className={`group relative w-full text-left bg-[#0d1b30] hover:bg-[#102040] hover:-translate-y-0.5 border ${isAkrab ? "border-amber-400/35 hover:border-amber-400/60" : "border-white/8 hover:border-blue-500/40"} rounded-2xl p-3.5 shadow-sm transition-all duration-150 flex flex-col gap-2.5 ${outOfStock ? "opacity-60" : ""}`}
    >
      <button
        type="button"
        disabled={outOfStock && !(isAkrab && !showQuotaDetail)}
        aria-expanded={isAkrab && !showQuotaDetail ? expanded : undefined}
        aria-label={
          isAkrab && !showQuotaDetail
            ? `${expanded ? "Tutup" : "Lihat"} rincian kuota ${cardTitle}`
            : `Beli ${isAkrab ? cardTitle : product.name}, ${quotaLines.join(", ")}, ${formatRupiah(product.price)}${outOfStock ? ", stok habis" : ""}`
        }
        onClick={() => {
          // Kartu Akrab: klik membuka/menutup rincian kuota; pembelian
          // lewat tombol Beli. Kartu lain: klik langsung checkout.
          if (isAkrab && !showQuotaDetail) setExpanded((v) => !v);
          else onSelect(product);
        }}
        className="w-full text-left flex flex-col gap-2.5 cursor-pointer active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded-xl disabled:cursor-not-allowed"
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
          {isAkrab && (
            <span className="flex items-center gap-0.5 text-[10px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded border bg-amber-400/15 text-amber-300 border-amber-400/40">
              <Flame className="w-2.5 h-2.5" aria-hidden="true" />
              Terlaris
            </span>
          )}
        </span>
        {!isAkrab && (
          <span className="flex items-center gap-1 text-[10px] text-slate-300 whitespace-nowrap">
            <Clock className="w-2.5 h-2.5" aria-hidden="true" />
            <span>{product.validity}</span>
          </span>
        )}
      </span>

      <span>
        <span className="block text-base font-black text-white leading-none">
          {cardTitle}
        </span>
        {(!isAkrab || detailVisible) &&
          quotaLines.map((line) => (
            <span
              key={line}
              className="block text-[11px] text-slate-300 mt-0.5 line-clamp-1 leading-snug"
            >
              {line}
            </span>
          ))}
        {isAkrab && !showQuotaDetail && (
          <span className="flex items-center gap-0.5 text-[11px] font-bold text-amber-300 mt-0.5">
            {expanded ? (
              <>
                Tutup rincian
                <ChevronUp className="w-3 h-3" aria-hidden="true" />
              </>
            ) : (
              <>
                Rincian kuota per area
                <ChevronDown className="w-3 h-3" aria-hidden="true" />
              </>
            )}
          </span>
        )}
      </span>

      <span className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1">
          <Package className="w-2.5 h-2.5 text-slate-500" aria-hidden="true" />
          <span className={`text-[10px] font-bold ${stockColor}`}>{stockDisplay}</span>
        </span>
        {isAkrab && (
          <span className="flex items-center gap-1 text-[10px] text-slate-300 whitespace-nowrap">
            <Clock className="w-2.5 h-2.5" aria-hidden="true" />
            <span>{product.validity}</span>
          </span>
        )}
      </span>

      </button>

      <span className="flex items-center justify-between pt-2 border-t border-white/5 mt-auto">
        <span className="text-[13px] sm:text-sm font-black text-emerald-400 font-mono whitespace-nowrap">
          {formatRupiah(product.price)}
        </span>
        <button
          type="button"
          disabled={outOfStock}
          onClick={() => onSelect(product)}
          aria-label={`Beli ${isAkrab ? cardTitle : product.name}, ${formatRupiah(product.price)}${outOfStock ? ", stok habis" : ""}`}
          className="px-2.5 py-1.5 shrink-0 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-[10px] font-black flex items-center gap-1 transition-all shadow-sm shadow-blue-600/30 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 disabled:cursor-not-allowed"
        >
          <Zap className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
          {outOfStock ? "Habis" : "Beli"}
        </button>
      </span>
    </div>
  );
}
