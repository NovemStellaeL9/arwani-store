"use client";

import React, { useState, useEffect, useMemo } from "react";
import Header from "@/components/Header";
import PhoneOperatorInput from "@/components/PhoneOperatorInput";
import CategoryTabs from "@/components/CategoryTabs";
import ProductCard from "@/components/ProductCard";
import AkrabAreaPicker from "@/components/AkrabAreaPicker";
import { useAkrabArea } from "@/lib/useAkrabArea";
import CheckoutModal from "@/components/CheckoutModal";
import { Product, PackageCategory, OperatorName } from "@/types/product";
import { detectOperator } from "@/utils/helpers";
import { isAkrabProduct } from "@/lib/quotaDetail";
import { Search, AlertCircle, Package, RefreshCw, Flame, ShieldAlert } from "lucide-react";

export default function Home() {
  const [phoneNumber, setPhoneNumber] = useState("");
  const [detectedOperator, setDetectedOperator] = useState<OperatorName | "">("");
  const [activeCategory, setActiveCategory] = useState<PackageCategory>("Semua");
  const [searchQuery, setSearchQuery] = useState("");
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isLive, setIsLive] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const { akrabArea, setAkrabArea } = useAkrabArea();

  const loadProducts = async () => {
    setIsLoading(true);
    setLoadError("");
    try {
      const res = await fetch("/api/products");
      const json = await res.json();
      if (Array.isArray(json.products) && json.products.length > 0) {
        // Produk cadangan dari server tetap dipakai walau status live gagal,
        // agar etalase tidak kosong saat provider bermasalah.
        setAllProducts(json.products);
        setIsLive(json.isLive ?? false);
        setLastUpdated(new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }));
        if (!json.success) {
          setLoadError("Data live belum dapat dimuat. Menampilkan katalog cadangan dari server.");
        }
      } else if (!json.success) {
        throw new Error(json.message || "Gagal memuat produk.");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Koneksi terputus saat memuat produk.";
      setLoadError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  useEffect(() => {
    if (
      activeCategory === "Akrab" &&
      detectedOperator !== "XL" &&
      detectedOperator !== "Axis"
    ) {
      setActiveCategory("Semua");
    }
  }, [activeCategory, detectedOperator]);

  const handlePhoneChange = (val: string) => {
    setPhoneNumber(val);
    const op = detectOperator(val) as OperatorName;
    setDetectedOperator(op || "");
  };

  const filteredProducts = useMemo(() => {
    return allProducts.filter((p) => {
      if (p.isAvailable === false) return false;
      if (detectedOperator && detectedOperator !== "Semua") {
        if (p.operator !== detectedOperator) return false;
      }
      if (activeCategory !== "Semua") {
        if (p.packageCategory !== activeCategory) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          p.name.toLowerCase().includes(q) ||
          p.desc.toLowerCase().includes(q) ||
          p.quota.toLowerCase().includes(q) ||
          p.validity.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [allProducts, detectedOperator, activeCategory, searchQuery]);

  // Deck Paket Akrab hanya tampil pada provider XL dan AXIS; provider
  // lain (termasuk belum memilih operator) tidak menampilkannya sama
  // sekali. Di XL/AXIS, seksi ini tidak ikut tersaring tab kategori
  // (Akrab berkategori Combo), pencarian tetap berlaku.
  const akrabProducts = useMemo(() => {
    if (detectedOperator !== "XL" && detectedOperator !== "Axis") {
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
        p.quota.toLowerCase().includes(q) ||
        p.validity.toLowerCase().includes(q)
      );
    });
  }, [allProducts, detectedOperator, searchQuery]);
  // Section khusus perpanjangan masa aktif: hanya produk berkategori
  // "Masa Aktif" dari katalog yang ada, dipisah dari Paket Lainnya.
  // Filter operator/kategori/pencarian yang aktif tetap berlaku.
  const masaAktifProducts = useMemo(
    () =>
      filteredProducts.filter(
        (p) => !isAkrabProduct(p) && p.packageCategory === "Masa Aktif"
      ),
    [filteredProducts]
  );
  const otherProducts = useMemo(
    () =>
      filteredProducts.filter(
        (p) => !isAkrabProduct(p) && p.packageCategory !== "Masa Aktif"
      ),
    [filteredProducts]
  );
  const shownCount =
    akrabProducts.length + masaAktifProducts.length + otherProducts.length;
  // Rincian kuota Akrab hanya dimunculkan saat memang dicari (pencarian
  // aktif) atau kabupaten/area sudah dipilih; selain itu kartu ringkas
  // dan rincian tampil bila kartunya diklik.
  const showAkrabDetail = searchQuery.trim() !== "" || akrabArea !== null;

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { Semua: 0 };
    allProducts.forEach((p) => {
      // Deck Akrab hanya di XL/AXIS, jadi di luar itu tidak ikut dihitung.
      if (
        isAkrabProduct(p) &&
        detectedOperator !== "XL" &&
        detectedOperator !== "Axis"
      ) {
        return;
      }
      if (!detectedOperator || detectedOperator === "Semua" || p.operator === detectedOperator) {
        counts.Semua = (counts.Semua || 0) + 1;
        counts[p.packageCategory] = (counts[p.packageCategory] || 0) + 1;
      }
    });
    counts.Akrab = akrabProducts.length;
    return counts;
  }, [allProducts, detectedOperator, akrabProducts]);

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-[#17352B]">
      <Header totalStock={allProducts.length} isLive={isLive} />

      {/* Hero referensi desain: ruang lega, judul serif, satu aksen sienna */}
      <section className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-2">
        <span className="rise inline-block border border-[#DDD5C4] bg-white rounded-full px-4 py-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#9C4A24]">
          Arwani Store
        </span>
        <h1
          className="rise font-serif-display font-medium text-4xl sm:text-6xl leading-[1.03] text-[#17352B] mt-5 max-w-3xl"
          style={{ animationDelay: "0.08s" }}
        >
          Kuota, masa aktif, token.{" "}
          <em className="text-[#B85C33]">Tanpa ribet.</em>
        </h1>
        <p
          className="rise text-base sm:text-lg leading-relaxed text-[#4A5A52] mt-4 max-w-xl"
          style={{ animationDelay: "0.16s" }}
        >
          Pilih provider, lihat paketnya, bayar QRIS atau GoPay, lalu
          konfirmasi lewat WhatsApp. Ringan dibuka di HP.
        </p>
      </section>

      {/* Main layout: 1-col mobile, 2-col desktop */}
      <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6">
        <div className="lg:grid lg:grid-cols-[320px_1fr] lg:gap-6">

          {/* ── SIDEBAR (desktop) / TOP SECTION (mobile) ── */}
          <div className="space-y-4 lg:sticky lg:top-20 lg:self-start lg:bg-[#FAF7F0] lg:pb-2">
            {/* Phone input */}
            <PhoneOperatorInput
              phoneNumber={phoneNumber}
              onPhoneChange={handlePhoneChange}
              detectedOperator={detectedOperator}
              onClear={() => { setPhoneNumber(""); setDetectedOperator(""); }}
              onOperatorSelectManual={(op) => setDetectedOperator(op)}
            />

            {/* Stock status card */}
            <div className="bg-white border border-[#DDD5C4] rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-[#9C4A24]" />
                  <span className="text-xs font-bold text-[#4A5A52] uppercase tracking-wider">Status Stok Server</span>
                </div>
                <button
                  onClick={loadProducts}
                  disabled={isLoading}
                  aria-label="Muat ulang stok produk"
                  className="p-2.5 min-h-11 min-w-11 flex items-center justify-center rounded-lg bg-[#F3EDE0] hover:bg-[#F3EDE0] text-[#5C6B62] hover:text-[#9C4A24] transition-colors disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B85C33]"
                  title="Refresh stok"
                >
                  <RefreshCw className={`w-3 h-3 ${isLoading ? "animate-spin" : ""}`} />
                </button>
              </div>

              {isLoading ? (
                <div className="space-y-2">
                  {[1, 2, 3].map(i => (
                    <div key={i} className="h-4 bg-[#F3EDE0] rounded animate-pulse" />
                  ))}
                </div>
              ) : (
                <>
                  {/* Total stock row */}
                  <div className="flex items-center justify-between py-2 border-b border-[#DDD5C4]">
                    <span className="text-[11px] text-[#5C6B62]">Total Produk Live</span>
                    <div className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      <span className="text-xs font-black text-emerald-700">{allProducts.length} produk</span>
                    </div>
                  </div>

                  {/* Per-operator breakdown */}
                  {["Telkomsel", "Indosat", "XL", "Axis", "Tri", "Smartfren", "PLN", "DANA", "Lainnya"].map(op => {
                    const count = allProducts.filter(p => p.operator === op).length;
                    return (
                      <div key={op} className="flex items-center justify-between">
                        <span className="text-[11px] text-[#5C6B62]">{op}</span>
                        <span className="text-[11px] font-bold text-[#17352B] font-mono">
                          {count} paket
                        </span>
                      </div>
                    );
                  })}

                  {lastUpdated && (
                    <p className="text-[10px] text-[#5C6B62] pt-1 border-t border-[#DDD5C4]">
                      Diperbarui pukul {lastUpdated}
                    </p>
                  )}
                </>
              )}
            </div>

            {/* Category tabs – inline on desktop */}
            <div className="hidden lg:block">
              <CategoryTabs
                activeCategory={activeCategory}
                onSelectCategory={setActiveCategory}
                productCounts={categoryCounts}
                showAkrabCategory={detectedOperator === "XL" || detectedOperator === "Axis"}
              />
            </div>
          </div>

          {/* ── MAIN CONTENT ── */}
          <div className="mt-4 lg:mt-0 space-y-3">
            {/* Category tabs – scroll on mobile */}
            <div className="lg:hidden">
              <CategoryTabs
                activeCategory={activeCategory}
                onSelectCategory={setActiveCategory}
                productCounts={categoryCounts}
                showAkrabCategory={detectedOperator === "XL" || detectedOperator === "Axis"}
              />
            </div>

            <h2 className="text-base sm:text-lg font-black text-[#17352B] leading-tight">
              Paket Data &amp; Produk Digital
            </h2>

            {/* Search + filter row */}
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <label htmlFor="home-search" className="block text-[11px] font-bold text-[#4A5A52] mb-1.5">
                  Cari paket data
                </label>
                <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#5C6B62] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="home-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari paket (10GB, unlimited...)"
                  className="w-full min-h-11 bg-white border border-[#DDD5C4] rounded-xl pl-9 pr-3 py-2.5 text-xs text-[#17352B] placeholder-[#7A857E] focus:border-[#B85C33]"
                />
                </div>
              </div>
              {(detectedOperator || searchQuery || activeCategory !== "Semua") && (
                <button
                  onClick={() => { setDetectedOperator(""); setSearchQuery(""); setActiveCategory("Semua"); }}
                  className="px-3 py-2.5 min-h-11 self-end bg-[#F3EDE0] hover:bg-[#F3EDE0] border border-[#DDD5C4] rounded-xl text-[10px] font-bold text-[#5C6B62] hover:text-[#9C4A24] transition-colors whitespace-nowrap"
                >
                  Reset
                </button>
              )}
            </div>

            {/* Result summary */}
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[11px] text-[#5C6B62]">
                {detectedOperator ? `Paket ${detectedOperator}` : "Semua operator"} •{" "}
                {activeCategory !== "Semua" ? activeCategory : "semua kategori"}
              </span>
              <span className="text-[10px] font-bold text-[#5C6B62] font-mono">
                {shownCount} paket
              </span>
            </div>

            {loadError && (
              <div
                role="alert"
                className="p-3.5 bg-red-500/10 border border-red-500/30 rounded-2xl text-xs text-red-700 flex items-center justify-between gap-3"
              >
                <span className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  {loadError}
                </span>
                <button
                  type="button"
                  onClick={loadProducts}
                  className="px-3 py-1.5 bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 rounded-lg font-bold text-red-800 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
                >
                  Coba Lagi
                </button>
              </div>
            )}

            {/* Product Grid */}
            {isLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="bg-white border border-[#DDD5C4] rounded-2xl p-3.5 h-44 animate-pulse space-y-2">
                    <div className="h-3 bg-[#F3EDE0] rounded w-2/3" />
                    <div className="h-5 bg-[#F3EDE0] rounded w-3/4 mt-2" />
                    <div className="h-3 bg-[#F3EDE0] rounded w-1/2" />
                    <div className="h-7 bg-[#F3EDE0] rounded-lg w-full mt-auto" />
                  </div>
                ))}
              </div>
            ) : shownCount > 0 ? (
              <div className="space-y-4">
                {akrabProducts.length > 0 && (
                  <section aria-label="Paket Akrab terlaris">
                    <h2 className="flex items-center gap-1.5 text-sm font-black text-[#9C4A24] mb-2">
                      <Flame className="w-4 h-4" aria-hidden="true" />
                      Terlaris · Paket Akrab
                    </h2>
                    <AkrabAreaPicker value={akrabArea} onChange={setAkrabArea} />
                    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5">
                      {akrabProducts.map((p) => (
                        <ProductCard key={p.id} product={p} akrabArea={akrabArea} showQuotaDetail={showAkrabDetail} onSelect={(prod) => { setSelectedProduct(prod); setIsModalOpen(true); }} />
                      ))}
                    </div>
                  </section>
                )}
                {masaAktifProducts.length > 0 && (
                  <section aria-label="Perpanjangan masa aktif">
                    <h2 className="flex items-center gap-1.5 text-sm font-black text-[#9C4A24] mb-1">
                      <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                      Perpanjangan Masa Aktif
                    </h2>
                    <p className="text-[11px] text-[#5C6B62] mb-2">
                      Khusus menambah masa berlaku kartu agar tidak terblokir, tanpa kuota data.
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5">
                      {masaAktifProducts.map((p) => (
                        <ProductCard key={p.id} product={p} onSelect={(prod) => { setSelectedProduct(prod); setIsModalOpen(true); }} />
                      ))}
                    </div>
                  </section>
                )}
                {otherProducts.length > 0 && (
                  <section aria-label="Paket lainnya">
                    {(akrabProducts.length > 0 || masaAktifProducts.length > 0) && (
                      <h2 className="text-sm font-black text-[#17352B] mb-2">
                        Paket Lainnya
                      </h2>
                    )}
                    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5">
                      {otherProducts.map((p) => (
                        <ProductCard key={p.id} product={p} onSelect={(prod) => { setSelectedProduct(prod); setIsModalOpen(true); }} />
                      ))}
                    </div>
                  </section>
                )}
              </div>
            ) : (
              <div className="bg-white border border-[#DDD5C4] rounded-2xl p-10 text-center space-y-3 mt-4">
                <div className="w-10 h-10 rounded-full bg-[#F3EDE0] flex items-center justify-center mx-auto">
                  <AlertCircle className="w-5 h-5 text-[#5C6B62]" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#17352B]">
                    {loadError && allProducts.length === 0 ? "Produk belum dapat dimuat" : "Tidak ada paket"}
                  </h3>
                  <p className="text-[11px] text-[#5C6B62] mt-1">
                    {loadError && allProducts.length === 0
                      ? "Periksa koneksi lalu coba muat ulang."
                      : "Coba ubah filter atau pilih operator lain."}
                  </p>
                </div>
                <button
                  onClick={() => { setActiveCategory("Semua"); setSearchQuery(""); setDetectedOperator(""); }}
                  className="px-4 py-2 bg-[#17352B] hover:bg-[#9C4A24] text-[#FAF7F0] rounded-xl text-xs font-bold transition-colors"
                >
                  Reset Filter
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Checkout Modal */}
      <CheckoutModal
        product={selectedProduct}
        initialPhoneNumber={phoneNumber}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
      />
    </div>
  );
}
