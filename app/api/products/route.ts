import { NextRequest, NextResponse } from "next/server";
import { fetchLiveStock, mapLiveProductToApp } from "@/lib/ruangkuota";
import { products as presetProducts } from "@/data/products";
import { Product } from "@/types/product";

export const dynamic = "force-dynamic";

function availableOnly(list: Product[]): Product[] {
  return list.filter((p) => p.isAvailable !== false);
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const operatorParam = searchParams.get("operator") || "";
    const categoryParam = searchParams.get("category") || "";
    const queryParam = searchParams.get("query")?.toLowerCase() || "";

    let allProducts: Product[] = availableOnly(presetProducts);
    let isLive = false;

    try {
      const liveList = await fetchLiveStock();
      if (Array.isArray(liveList) && liveList.length > 0) {
        const seen = new Set<string>();
        const liveProducts: Product[] = [];

        liveList.forEach((p, idx) => {
          const mapped = mapLiveProductToApp(p, idx);
          const dedupeKey = `${mapped.code.toLowerCase()}::${mapped.operator}::${mapped.packageCategory}`;
          if (!seen.has(dedupeKey)) {
            seen.add(dedupeKey);
            liveProducts.push(mapped);
          }
        });

        // Live menggantikan preset hanya untuk kode yang sama. Preset dengan
        // kode lain tetap tampil agar katalog tidak menyusut saat provider
        // mengembalikan daftar yang lebih pendek.
        const liveCodes = new Set(liveProducts.map((p) => p.code.toLowerCase()));
        const presetOnly = availableOnly(presetProducts).filter(
          (p) => !liveCodes.has(p.code.toLowerCase())
        );
        allProducts = availableOnly([...liveProducts, ...presetOnly]);
        isLive = true;
      }
    } catch {
      allProducts = availableOnly(presetProducts);
    }

    let filtered = allProducts;
    if (operatorParam && operatorParam !== "Semua") {
      filtered = filtered.filter(
        (p) => p.operator.toLowerCase() === operatorParam.toLowerCase()
      );
    }

    if (categoryParam && categoryParam !== "Semua") {
      filtered = filtered.filter(
        (p) =>
          p.packageCategory.toLowerCase() === categoryParam.toLowerCase() ||
          p.category.toLowerCase().includes(categoryParam.toLowerCase())
      );
    }

    if (queryParam) {
      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(queryParam) ||
          p.desc.toLowerCase().includes(queryParam) ||
          p.quota.toLowerCase().includes(queryParam) ||
          p.code.toLowerCase().includes(queryParam)
      );
    }

    return NextResponse.json({
      success: true,
      total: filtered.length,
      products: filtered,
      isLive,
      timestamp: new Date().toISOString(),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Terjadi kendala saat memuat produk";
    return NextResponse.json(
      {
        success: false,
        message,
        products: availableOnly(presetProducts),
        isLive: false,
      },
      { status: 500 }
    );
  }
}
