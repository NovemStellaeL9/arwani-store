import { Product, OperatorName, PackageCategory } from "@/types/product";
import { calculateSellingPrice } from "@/utils/helpers";

export interface RuangKuotaProduct {
  code: string;
  name: string;
  category: string;
  stock: number;
  price: number;
  isAvailable?: boolean;
  available?: boolean;
  status?: string;
}

export interface PurchaseResult {
  success: boolean;
  refid: string;
  trxuuid: string;
  userid?: string;
  username?: string;
  status: "00" | "01" | "02" | string;
  productcode: string;
  phonenumber: string;
  price: number;
  saldoawal?: number;
  saldoakhir?: number;
  time?: string;
  message: string;
  raw: string;
}

export const RUANG_KUOTA_API_KEY = process.env.RUANG_KUOTA_API_KEY || "";

export const SERVICE_BASE_URL =
  process.env.RUANG_KUOTA_BASE_URL || "https://service.ruang-kuota.my.id";

export function parseReportString(text: string): PurchaseResult {
  const cleanText = text.replace(/^report\?/, "").trim();
  const params = new URLSearchParams(cleanText);

  const status = params.get("status") || "02";
  const refid = params.get("refid") || "";
  const trxuuid = params.get("trxuuid") || "";
  const productcode = params.get("productcode") || "";
  const phonenumber = params.get("phonenumber") || "";
  const message = params.get("message") || "";
  const price = Number(params.get("price")) || 0;
  const saldoawal = Number(params.get("saldoawal")) || 0;
  const saldoakhir = Number(params.get("saldoakhir")) || 0;
  const time = params.get("time") || "";
  const userid = params.get("userid") || "";
  const username = params.get("username") || "";

  return {
    success: status === "00",
    refid,
    trxuuid,
    userid,
    username,
    status,
    productcode,
    phonenumber,
    price,
    saldoawal,
    saldoakhir,
    time,
    message,
    raw: text,
  };
}

export async function fetchLiveStock(): Promise<RuangKuotaProduct[]> {
  if (!RUANG_KUOTA_API_KEY) {
    throw new Error("RUANG_KUOTA_API_KEY belum diatur di environment server");
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 7000);

  try {
    const response = await fetch(`${SERVICE_BASE_URL}/user/products/stock`, {
      headers: {
        "x-api-key": RUANG_KUOTA_API_KEY,
      },
      cache: "no-store",
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Gagal memuat produk dari server penyedia: HTTP ${response.status}`);
    }

    const json = (await response.json()) as {
      success: boolean;
      data?: { products: RuangKuotaProduct[] };
    };

    if (!json.success || !json.data || !Array.isArray(json.data.products)) {
      throw new Error("Format respon server produk tidak sesuai");
    }

    // Produk stok 0 tetap diteruskan agar etalase bisa menandainya sebagai habis.
    // Hanya produk pengecekan internal provider yang dibuang.
    return json.data.products.filter((p) => {
      const nameLower = (p.name || "").toLowerCase();
      return Boolean(p.code) && !nameLower.includes("cek pln");
    });
  } catch (err: unknown) {
    clearTimeout(timeoutId);
    throw err;
  }
}

export function isProviderConfigured(): boolean {
  return Boolean(RUANG_KUOTA_API_KEY && SERVICE_BASE_URL);
}

async function callPurchaseEndpoint(params: {
  productcode: string;
  phonenumber: string;
  refid: string;
}): Promise<PurchaseResult> {
  const query = new URLSearchParams({
    apikey: RUANG_KUOTA_API_KEY,
    productcode: params.productcode,
    phonenumber: params.phonenumber,
    refid: params.refid,
  });

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${SERVICE_BASE_URL}/user/purchase?${query.toString()}`, {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
    });
    const text = await response.text();
    return parseReportString(text);
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function executePurchase(params: {
  productcode: string;
  phonenumber: string;
  refid: string;
}): Promise<PurchaseResult> {
  return callPurchaseEndpoint(params);
}

/**
 * Verifikasi status transaksi ke provider via refid.
 *
 * Dokumentasi RuangKuota: mengirim ulang request /user/purchase dengan
 * refid yang SAMA adalah cek status — tidak membuat order baru dan saldo
 * tidak dipotong. Refid bersifat per-user, jadi hanya pemilik API key yang
 * bisa membaca statusnya. Inilah dasar kepercayaan webhook: payload webhook
 * sendiri tidak pernah dipercaya, status asli selalu ditanyakan ke provider.
 *
 * Catatan rate limit: provider memberlakukan cooldown 30 detik antar
 * transaksi per akun. Cek status memakai endpoint yang sama, jadi panggilan
 * verifikasi yang terlalu rapat bisa menjawab status 01 "harap tunggu".
 * Pemanggil harus memperlakukan jawaban itu sebagai "belum jelas" dan
 * mencoba lagi nanti, bukan sebagai kegagalan final.
 */
export async function checkPurchaseStatus(params: {
  productcode: string;
  phonenumber: string;
  refid: string;
}): Promise<PurchaseResult> {
  return callPurchaseEndpoint(params);
}

/**
 * Memetakan produk live dari provider menjadi format Product aplikasi
 * dengan kalkulasi harga jual akhir (Selling Price) via calculateSellingPrice(costPrice).
 */
function wordTokens(text: string): string[] {
  return text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
}

export function mapLiveProductToApp(p: RuangKuotaProduct, index: number): Product {
  let name = (p.name || "").trim();
  if (!name && p.code === "50gbTri") {
    name = "Tri Data Happy 50GB, 28 Hari";
  }
  if (!name) {
    name = `Paket ${p.code}`;
  }

  const nameLower = name.toLowerCase();
  const nameTokens = wordTokens(name);
  const catTokens = wordTokens(p.category || "");
  const hasWord = (word: string) =>
    nameTokens.includes(word) || catTokens.includes(word);
  const hasTokenPrefix = (prefix: string) =>
    nameTokens.some((t) => t.startsWith(prefix)) ||
    catTokens.some((t) => t.startsWith(prefix));

  // Urutan penting: PLN dicek sebelum Tri agar kata "listrik" tidak tertarik
  // ke Tri, dan pencocokan memakai token utuh, bukan potongan substring.
  let operator: OperatorName = "Lainnya";
  if (hasWord("pln") || hasWord("listrik")) {
    operator = "PLN";
  } else if (hasWord("smartfren")) {
    operator = "Smartfren";
  } else if (hasWord("telkomsel") || hasWord("byu")) {
    operator = "Telkomsel";
  } else if (hasWord("indosat") || hasWord("im3") || hasWord("freedom")) {
    operator = "Indosat";
  } else if (hasWord("axis")) {
    operator = "Axis";
  } else if (hasWord("tri")) {
    operator = "Tri";
  } else if (
    hasWord("xl") ||
    hasWord("akrab") ||
    hasTokenPrefix("flex")
  ) {
    operator = "XL";
  } else if (hasWord("dana")) {
    operator = "DANA";
  }

  const daysMatch = nameLower.match(/(\d{1,3})\s*(hari|h)\b/);
  const validityDays = daysMatch ? Number(daysMatch[1]) : null;

  let packageCategory: PackageCategory = "Bulanan";
  if (nameLower.includes("masa aktif")) {
    packageCategory = "Masa Aktif";
  } else if (nameLower.includes("unlimited") || hasWord("fup")) {
    packageCategory = "Unlimited";
  } else if (validityDays !== null && validityDays <= 6) {
    packageCategory = "Harian";
  } else if (validityDays !== null && validityDays <= 21) {
    packageCategory = "Mingguan";
  } else if (
    hasWord("akrab") ||
    catTokens.includes("akrab") ||
    hasWord("v2") ||
    hasWord("v4") ||
    hasWord("v5")
  ) {
    packageCategory = "Combo";
  }

  // Quota match
  const quotaMatch = name.match(/(\d+(\.\d+)?\s*(GB|MB))/i);
  let quota = quotaMatch ? quotaMatch[0].toUpperCase() : "Kuota Data";
  if (operator === "PLN") quota = "Token Listrik";
  else if (operator === "DANA") quota = "Saldo DANA";
  else if (packageCategory === "Masa Aktif") quota = "Masa Aktif";
  else if (nameLower.includes("pulsa")) quota = "Pulsa Transfer";

  let validity = "28 - 30 Hari";
  if (nameLower.includes("360 hari")) validity = "360 Hari";
  else if (nameLower.includes("180 hari")) validity = "180 Hari";
  else if (nameLower.includes("90 hari")) validity = "90 Hari";
  else if (nameLower.includes("4 bulan")) validity = "120 Hari";
  else if (validityDays !== null) validity = `${validityDays} Hari`;

  const costPrice = p.price;
  const sellingPrice = calculateSellingPrice(costPrice);
  const markup = sellingPrice - costPrice;
  const stock = Number.isFinite(Number(p.stock)) ? Number(p.stock) : 0;

  let isAvailable = true;
  if (typeof p.isAvailable === "boolean") isAvailable = p.isAvailable;
  else if (typeof p.available === "boolean") isAvailable = p.available;
  else if (typeof p.status === "string") {
    isAvailable = !["inactive", "nonaktif", "disabled", "unavailable"].includes(
      p.status.toLowerCase()
    );
  }

  return {
    id: `LIVE-${p.code}-${index}`,
    code: p.code,
    name,
    operator,
    packageCategory,
    category: p.category,
    costPrice,
    price: sellingPrice,
    markup,
    validity,
    quota,
    desc: `${quota} resmi server pusat. Masa aktif ${validity}.`,
    stock,
    isAvailable,
    isPopular: costPrice >= 35000 && costPrice <= 90000,
  };
}
