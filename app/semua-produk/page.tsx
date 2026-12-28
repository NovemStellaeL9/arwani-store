"use client";

import React, { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Product, PackageCategory, OperatorName } from "@/types/product";
import ProductCard from "@/components/ProductCard";
import AkrabAreaPicker from "@/components/AkrabAreaPicker";
import { useAkrabArea } from "@/lib/useAkrabArea";
import CheckoutModal from "@/components/CheckoutModal";
import { getOperatorMeta } from "@/utils/helpers";
import { isAkrabProduct } from "@/lib/quotaDetail";
import {
  ArrowLeft,
  Search,
  Loader2,
  AlertCircle,
  Clock,
  CalendarDays,
  CalendarRange,
  Users,
  ShieldAlert,
  Layers,
  Flame,
  Infinity as InfinityIcon,
} from "lucide-react";

const OPERATORS: OperatorName[] = [
  "Semua",
  "Telkomsel",
  "Indosat",
  "XL",
  "Axis",
  "Tri",
  "Smartfren",
  "PLN",
  "DANA",
  "Lainnya",
];

const CATEGORIES: {
  id: PackageCategory;
  label: string;
  icon: React.ElementType;
}[] = [
  { id: "Bulanan", label: "Paket Bulanan", icon: CalendarRange },
  { id: "Akrab", label: "Paket Akrab", icon: Flame },
  { id: "Semua", label: "Semua", icon: Layers },
  { id: "Harian", label: "Harian", icon: Clock },
  { id: "Mingguan", label: "Mingguan", icon: CalendarDays },
  { id: "Combo", label: "Combo / Akrab", icon: Users },
  { id: "Unlimited", label: "Unlimited", icon: InfinityIcon },
  { id: "Masa Aktif", label: "Masa Aktif", icon: ShieldAlert },
];

type SortOption = "Default" | "Termurah" | "Termahal" | "AZ";

function CatalogContent() {
  const searchParams = useSearchParams();

  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [activeOperator, setActiveOperator] = useState<OperatorName>("Semua");
  const [activeCategory, setActiveCategory] = useState<PackageCategory>("Semua");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("Default");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Modal checkout
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { akrabArea, setAkrabArea } = useAkrabArea();

  useEffect(() => {
    const catParam = searchParams.get("category");
    const opParam = searchParams.get("operator");
    const queryParam = searchParams.get("query");

    if (catParam) {
      setActiveCategory(catParam as PackageCategory);
    }
    if (opParam) {
      setActiveOperator(opParam as OperatorName);
    }
    if (queryParam) setSearchQuery(queryParam);
  }, [searchParams]);

  const fetchProducts = React.useCallback(async () => {
    setIsLoading(true);
    setLoadError("");
    try {
      const res = await fetch("/api/products");
      const json = await res.json();
      if (Array.isArray(json.products) && json.products.length > 0) {
        setAllProducts(json.products);
        if (!json.success) {
          setLoadError("Data live belum dapat dimuat. Menampilkan katalog cadangan dari server.");
        }
      } else {
        throw new Error(json.message || "Gagal memuat produk.");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Koneksi terputus saat memuat katalog produk.";
      setLoadError(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Deck Paket Akrab hanya tampil pada provider XL dan AXIS; provider
  // lain (termasuk Semua) tidak menampilkannya sama sekali. Di XL/AXIS
  // seksi ini tidak ikut tersaring kategori, pencarian tetap berlaku.
  const akrabProducts = useMemo(() => {
    if (activeOperator !== "XL" && activeOperator !== "Axis") {
      return [];
    }
    const q = searchQuery.trim().toLowerCase();
    return allProducts.filter((p) => {
      if (p.isAvailable === false || !isAkrabProduct(p)) return false;
      if (!q) return true;
      return (
        "akrab".includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.desc.toLowerCase().includes(q) ||
        p.quota.toLowerCase().includes(q)
      );
    });
  }, [allProducts, activeOperator, searchQuery]);

  const filteredProducts = useMemo(() => {
    let list = allProducts.filter((p) => {
      if (p.isAvailable === false) return false;
      if (isAkrabProduct(p)) return false;
      if (activeOperator !== "Semua") {
        if (p.operator !== activeOperator) return false;
      }

      if (activeCategory !== "Semua") {
        if (p.packageCategory !== activeCategory) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          p.name.toLowerCase().includes(q) ||
          p.desc.toLowerCase().includes(q) ||
          p.quota.toLowerCase().includes(q);
        if (!match) return false;
      }

      return true;
    });

    if (sortBy === "Termurah") {
      list = [...list].sort((a, b) => a.price - b.price);
    } else if (sortBy === "Termahal") {
      list = [...list].sort((a, b) => b.price - a.price);
    } else if (sortBy === "AZ") {
      list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    // Urutan default apa adanya; Paket Akrab tampil di seksinya sendiri.

    return list;
  }, [allProducts, activeOperator, activeCategory, searchQuery, sortBy]);

  // Section khusus perpanjangan masa aktif dari katalog yang ada.
  const masaAktifProducts = filteredProducts.filter(
    (p) => p.packageCategory === "Masa Aktif"
  );
  const otherProducts = filteredProducts.filter(
    (p) => p.packageCategory !== "Masa Aktif"
  );
  // Rincian kuota Akrab hanya saat dicari (pencarian aktif) atau
  // kabupaten/area dipilih; selain itu expand lewat klik kartu.
  const showAkrabDetail = searchQuery.trim() !== "" || akrabArea !== null;

  return (
    <div className="min-h-screen bg-[#FAF7F0] px-4 py-5 pb-28 text-[#17352B] space-y-4">
      {/* Top Header */}
      <div className="flex items-center gap-3">
        <Link
          href="/"
          className="p-2 bg-[#F3EDE0] hover:bg-[#F3EDE0] border border-[#DDD5C4] rounded-xl transition-colors text-[#4A5A52] hover:text-[#9C4A24]"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-base font-black tracking-wide">Katalog Produk Tersedia</h1>
          <p className="text-[11px] text-[#5C6B62]">
            Semua produk dari server pusat. Produk yang habis ditandai pada kartunya.
          </p>
        </div>
      </div>

      {/* Operator Filter Horizontal Scroll */}
      <div>
        <span className="text-[10px] font-bold text-[#5C6B62] uppercase tracking-wider block mb-2 px-1">
          Pilih Layanan / Operator
        </span>
        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none no-scrollbar">
          {OPERATORS.map((op) => {
            const isSelected = activeOperator === op;
            const meta = getOperatorMeta(op);
            return (
              <button
                key={op}
                onClick={() => setActiveOperator(op)}
                className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                  isSelected
                    ? "bg-[#17352B] border-[#B85C33] text-[#FAF7F0] shadow-md shadow-black/10"
                    : "bg-white border-[#DDD5C4] text-[#4A5A52] hover:text-[#9C4A24]"
                }`}
              >
                {op !== "Semua" && (
                  <div className="w-4 h-4 relative flex-shrink-0">
                    <Image
                      src={meta.logo}
                      alt={op}
                      width={16}
                      height={16}
                      className="object-contain"
                    />
                  </div>
                )}
                <span>{op}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Filter Horizontal Scroll */}
      <div>
        <span className="text-[10px] font-bold text-[#5C6B62] uppercase tracking-wider block mb-2 px-1">
          Kategori Paket
        </span>
        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none no-scrollbar">
          {CATEGORIES.filter((cat) => cat.id !== "Akrab" || activeOperator === "XL" || activeOperator === "Axis").map((cat) => {
            const isSelected = activeCategory === cat.id;
            const Icon = cat.icon;
            return (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                  isSelected
                    ? "bg-[#B85C33]/15 border-blue-400 text-[#9C4A24] font-bold"
                    : "bg-white border-[#DDD5C4] text-[#5C6B62] hover:text-[#9C4A24]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search Input & Sort */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#5C6B62] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari kuota (misal: 15 GB, 28 hari)..."
            className="w-full bg-white border border-[#DDD5C4] rounded-2xl pl-10 pr-4 py-2.5 text-xs text-[#17352B] placeholder-[#7A857E] focus:outline-none focus:border-[#B85C33]"
          />
        </div>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortOption)}
          aria-label="Urutkan paket kuota"
          className="bg-white border border-[#DDD5C4] rounded-2xl px-3 py-2.5 text-xs text-[#33473D] outline-none focus:border-[#B85C33]"
        >
          <option value="Default">Urutan Default</option>
          <option value="Termurah">Termurah</option>
          <option value="Termahal">Termahal</option>
          <option value="AZ">Nama A-Z</option>
        </select>
      </div>

      {/* Info Count */}
      <div className="flex items-center justify-between text-[11px] text-[#5C6B62] px-1">
        <span>Menampilkan {akrabProducts.length + filteredProducts.length} produk</span>
        {(activeOperator !== "Semua" || activeCategory !== "Semua" || searchQuery) && (
          <button
            onClick={() => {
              setActiveOperator("Semua");
              setActiveCategory("Semua");
              setSearchQuery("");
            }}
            className="text-[#9C4A24] hover:text-[#9C4A24] font-bold"
          >
            Reset Filter
          </button>
        )}
      </div>

      {/* Error / Loading / Content */}
      {loadError && (
        <div
          role="alert"
          className="p-4 bg-red-500/10 border border-red-500/30 rounded-2xl text-xs text-red-600 flex items-center justify-between gap-2"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            {loadError}
          </span>
          <button
            type="button"
            onClick={fetchProducts}
            className="px-3 py-1.5 bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 rounded-lg font-bold text-red-800 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 py-8">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="bg-white border border-[#DDD5C4] rounded-3xl p-4 h-52 animate-pulse space-y-3"
            >
              <div className="h-5 bg-[#F3EDE0] rounded-lg w-1/2"></div>
              <div className="h-4 bg-[#F3EDE0] rounded-lg w-3/4"></div>
              <div className="h-8 bg-[#F3EDE0] rounded-xl w-full mt-6"></div>
            </div>
          ))}
        </div>
      ) : akrabProducts.length + filteredProducts.length > 0 ? (
        <>
          {akrabProducts.length > 0 && (
            <section aria-label="Paket Akrab terlaris" className="space-y-3">
              <h2 className="flex items-center gap-1.5 text-sm font-black text-[#9C4A24]">
                <Flame className="w-4 h-4" aria-hidden="true" />
                Terlaris · Paket Akrab
              </h2>
              <AkrabAreaPicker value={akrabArea} onChange={setAkrabArea} />
              <div className="grid grid-cols-2 gap-3">
                {akrabProducts.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    akrabArea={akrabArea}
                    showQuotaDetail={showAkrabDetail}
                    onSelect={(item) => {
                      setSelectedProduct(item);
                      setIsModalOpen(true);
                    }}
                  />
                ))}
              </div>
            </section>
          )}
          {masaAktifProducts.length > 0 && (
            <section aria-label="Perpanjangan masa aktif" className="space-y-3">
              <div>
                <h2 className="flex items-center gap-1.5 text-sm font-black text-[#9C4A24]">
                  <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                  Perpanjangan Masa Aktif
                </h2>
                <p className="text-[11px] text-[#5C6B62] mt-0.5">
                  Khusus menambah masa berlaku kartu agar tidak terblokir, tanpa kuota data.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {masaAktifProducts.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    onSelect={(item) => {
                      setSelectedProduct(item);
                      setIsModalOpen(true);
                    }}
                  />
                ))}
              </div>
            </section>
          )}
          {otherProducts.length > 0 &&
            (akrabProducts.length > 0 || masaAktifProducts.length > 0) && (
              <h2 className="text-sm font-black text-[#17352B]">Paket Lainnya</h2>
            )}
          <div className="grid grid-cols-2 gap-3">
            {otherProducts.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                akrabArea={akrabArea}
                onSelect={(item) => {
                  setSelectedProduct(item);
                  setIsModalOpen(true);
                }}
              />
            ))}
          </div>
        </>
      ) : (
        <div className="bg-white border border-[#DDD5C4] rounded-3xl p-8 text-center space-y-3 my-4">
          <p className="text-sm font-bold text-[#17352B]">Tidak ada paket yang cocok.</p>
          <p className="text-xs text-[#5C6B62]">
            Coba ubah kata kunci, operator, atau kategori yang dipilih.
          </p>
        </div>
      )}

      {/* Checkout Modal */}
      <CheckoutModal
        product={selectedProduct}
        initialPhoneNumber=""
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </div>
  );
}

export default function SemuaProdukPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF7F0] flex items-center justify-center text-[#17352B]">
          <Loader2 className="w-6 h-6 animate-spin text-[#9C4A24]" />
        </div>
      }
    >
      <CatalogContent />
    </Suspense>
  );
}
