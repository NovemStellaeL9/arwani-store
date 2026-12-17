import { Product } from "@/types/product";

export interface QuotaAreaRow {
  area: string;
  quota: string;
}

export interface QuotaDetail {
  areaBreakdown?: QuotaAreaRow[];
  benefits?: string[];
  notes?: string[];
  warning?: string;
}

// Peringatan ini berlaku untuk semua paket Akrab: nomor tujuan yang masih
// punya paket akrab atau bonus akrab akan gagal diorder otomatis.
export const AKRAB_WARNING =
  "Pastikan nomor tidak memiliki paket akrab atau bonus paket akrab, jika masih ada paket akrab atau bonus akrab orderan otomatis akan gagal. Pastikan nomor tujuan benar, nomor yang salah tidak bisa diganti.";

// Penjelasan tanpa angka: besaran kuota lokal Akrab memang berbeda per area
// nomor tujuan, dan rincian per area hanya diisi untuk produk yang datanya
// sudah terverifikasi dari halaman detail provider.
export const AKRAB_AREA_EXPLANATION =
  "Kuota lokal mengikuti area nomor tujuan (Area 1 sampai Area 4) dan besarnya berbeda di setiap area.";

// Seluruh varian Akrab di katalog provider: V1, V2, V3, V4, V5, V6, BASIC,
// COMBO, LARGE, MAX, JUMBO, ULTRA dengan kode toko RKA13, RKA38, RKA19,
// RKA25, RKA31, RKA76, RKA47, RKA50, RKA55, RKA63, RKA64, RKA88. Preset kami
// hanya memuat V2, V4, V5, jadi varian lain hanya muncul lewat produk live
// dan harus tetap dikenali sebagai Akrab.
const AKRAB_VARIANT_NAMES = new Set([
  "V1",
  "V2",
  "V3",
  "V4",
  "V5",
  "V6",
  "BASIC",
  "COMBO",
  "LARGE",
  "MAX",
  "JUMBO",
  "ULTRA",
  "BASIC MINUS",
  "LARGE MINUS",
  "MAX MINUS",
]);

export function isAkrabProduct(
  product: Pick<Product, "category" | "name" | "code">
): boolean {
  const category = (product.category || "").toUpperCase();
  const name = (product.name || "").trim().toUpperCase();
  const code = (product.code || "").trim().toUpperCase();
  return (
    category.includes("AKRAB") ||
    code.startsWith("RKA") ||
    AKRAB_VARIANT_NAMES.has(name)
  );
}

const AKRAB_SHARED_NOTES = [
  "Rewards tidak masuk, tunggu 1 x 24 jam, baru komplain",
  "Official, Resmi dan Bergaransi",
  "Masa aktif 27 - 30 Hari",
];

function akrabBenefits(kuotaBersama: string): string[] {
  return [
    `Kuota bersama ${kuotaBersama}`,
    "Bonus kuota My Rewards",
    "Kuota Nasional",
    "Kuota lokal sesuai area",
  ];
}

function akrabDetail(
  areas: [string, string, string, string],
  kuotaBersama: string
): QuotaDetail {
  return {
    areaBreakdown: [
      { area: "Area 1", quota: areas[0] },
      { area: "Area 2", quota: areas[1] },
      { area: "Area 3", quota: areas[2] },
      { area: "Area 4", quota: areas[3] },
    ],
    benefits: akrabBenefits(kuotaBersama),
    notes: AKRAB_SHARED_NOTES,
  };
}

// Rincian per area dan kuota bersama per varian, sesuai halaman detail produk
// provider dari screenshot dan rekaman layar user 2026-12-05. JUMBO (RKA64)
// belum punya rincian karena detailnya belum pernah ditampilkan user, jadi
// angkanya sengaja tidak diisi.
const AKRAB_DETAILS: Record<string, { providerCode: string; detail: QuotaDetail }> = {
  V1: {
    providerCode: "RKA13",
    detail: akrabDetail(["13 - 15 GB", "15 - 17 GB", "20 - 22 GB", "30 - 32 GB"], "0 GB"),
  },
  V3: {
    providerCode: "RKA19",
    detail: akrabDetail(["19 - 21 GB", "21 - 23 GB", "26 - 28 GB", "36 - 38 GB"], "0 GB"),
  },
  V4: {
    providerCode: "RKA25",
    detail: akrabDetail(["25 - 27 GB", "27 - 29 GB", "32 - 34 GB", "42 - 44 GB"], "12.5 GB"),
  },
  V5: {
    providerCode: "RKA31",
    detail: akrabDetail(["31 - 33 GB", "33 - 35 GB", "38 - 40 GB", "48 - 50 GB"], "17 GB"),
  },
  V2: {
    providerCode: "RKA38",
    detail: akrabDetail(["38 - 40 GB", "40 - 42 GB", "45 - 47 GB", "55 - 57 GB"], "25 GB"),
  },
  BASIC: {
    providerCode: "RKA47",
    detail: akrabDetail(["47 - 49 GB", "49 - 51 GB", "54 - 56 GB", "64 - 66 GB"], "33 GB"),
  },
  COMBO: {
    providerCode: "RKA50",
    detail: akrabDetail(["51 - 53 GB", "53 - 55 GB", "58 - 60 GB", "68 - 70 GB"], "37.5 GB"),
  },
  LARGE: {
    providerCode: "RKA55",
    detail: akrabDetail(["55 - 57 GB", "57 - 59 GB", "61 - 63 GB", "71 - 73 GB"], "41 GB"),
  },
  MAX: {
    providerCode: "RKA63",
    detail: akrabDetail(["63 - 65 GB", "65 - 67 GB", "70 - 72 GB", "80 - 82 GB"], "50 GB"),
  },
  V6: {
    providerCode: "RKA76",
    detail: akrabDetail(["76 - 78 GB", "78 - 80 GB", "83 - 85 GB", "93 - 95 GB"], "0 GB"),
  },
  ULTRA: {
    providerCode: "RKA88",
    detail: akrabDetail(["88 - 90 GB", "90 - 92 GB", "95 - 97 GB", "103 - 106 GB"], "75 GB"),
  },
};

export function getQuotaDetail(product: Product): QuotaDetail | undefined {
  if (!isAkrabProduct(product)) {
    return undefined;
  }

  const code = (product.code || "").trim().toUpperCase();
  const name = (product.name || "").trim().toUpperCase();

  for (const [variantName, entry] of Object.entries(AKRAB_DETAILS)) {
    if (code === entry.providerCode || name === variantName) {
      return { ...entry.detail, warning: AKRAB_WARNING };
    }
  }

  return { warning: AKRAB_WARNING };
}

// Nama seri/jenis Akrab untuk judul kartu, mis. "V5", "Basic", "Jumbo".
// Diambil dari nama produk preset atau kode provider produk live (RKAxx),
// termasuk JUMBO (RKA64) yang rincian kuotanya belum terverifikasi.
const AKRAB_CODE_TO_VARIANT: Record<string, string> = {
  ...Object.fromEntries(
    Object.entries(AKRAB_DETAILS).map(([variant, entry]) => [
      entry.providerCode,
      variant,
    ])
  ),
  RKA64: "JUMBO",
  RKAM47: "BASIC MINUS",
  RKAM55: "LARGE MINUS",
  RKAM63: "MAX MINUS",
};

function formatVariantName(variant: string): string {
  if (/^V\d+$/.test(variant)) return variant;
  return variant
    .split(" ")
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(" ");
}

export function getAkrabVariantName(
  product: Pick<Product, "category" | "name" | "code">
): string | undefined {
  if (!isAkrabProduct(product)) return undefined;
  const name = (product.name || "").trim().toUpperCase();
  if (AKRAB_VARIANT_NAMES.has(name)) return formatVariantName(name);
  const code = (product.code || "").trim().toUpperCase();
  const variant = AKRAB_CODE_TO_VARIANT[code];
  return variant ? formatVariantName(variant) : undefined;
}

export type AkrabArea = 1 | 2 | 3 | 4;

export const AKRAB_AREAS: AkrabArea[] = [1, 2, 3, 4];

export interface AkrabAreaQuota {
  // Kuota lokal persis untuk area terpilih, mis. "48 - 50 GB".
  localQuota?: string;
  // Kuota bersama bila ada, mis. "17 GB". Varian 0 GB tidak ditampilkan.
  sharedQuota?: string;
}

// Kuota Akrab untuk satu area nomor tujuan, dari rincian terverifikasi di
// atas. Varian tanpa rincian (JUMBO) tidak diberi angka.
export function getAkrabQuotaForArea(
  product: Product,
  area: AkrabArea
): AkrabAreaQuota {
  const detail = getQuotaDetail(product);
  const result: AkrabAreaQuota = {};
  const row = detail?.areaBreakdown?.find((r) => r.area === `Area ${area}`);
  if (row) result.localQuota = row.quota;
  const shared = detail?.benefits?.find((b) => b.startsWith("Kuota bersama "));
  if (shared) {
    const value = shared.replace("Kuota bersama ", "").trim();
    if (value && value !== "0 GB") result.sharedQuota = value;
  }
  return result;
}

export interface AkrabQuotaSummary {
  // Rentang kuota lokal dari area terkecil sampai terbesar, mis. "31–50 GB".
  localRange?: string;
  // Kuota bersama bila ada, mis. "17 GB". Varian 0 GB tidak ditampilkan.
  sharedQuota?: string;
}

// Ringkasan kuota untuk bawah judul kartu, dihitung dari rincian per area
// terverifikasi di atas. Varian tanpa rincian (JUMBO) tidak diberi angka.
export function getAkrabQuotaSummary(product: Product): AkrabQuotaSummary {
  const detail = getQuotaDetail(product);
  const summary: AkrabQuotaSummary = {};
  const rows = detail?.areaBreakdown;
  if (rows && rows.length > 0) {
    const lows = rows.map((r) => parseFloat(r.quota));
    const highs = rows.map((r) => {
      const parts = r.quota.split("-").map((s) => parseFloat(s));
      return parts[parts.length - 1];
    });
    const min = Math.min(...lows.filter((n) => !Number.isNaN(n)));
    const max = Math.max(...highs.filter((n) => !Number.isNaN(n)));
    if (Number.isFinite(min) && Number.isFinite(max)) {
      summary.localRange = `${min}–${max} GB`;
    }
  }
  const shared = detail?.benefits?.find((b) => b.startsWith("Kuota bersama "));
  if (shared) {
    const value = shared.replace("Kuota bersama ", "").trim();
    if (value && value !== "0 GB") summary.sharedQuota = value;
  }
  return summary;
}
