import { TransactionRecord, TransactionStatus } from "@/types/product";

export interface WebhookLog {
  id: string;
  receivedAt: string;
  headers: Record<string, string>;
  body: Record<string, unknown> | string;
  status?: string;
  message?: string;
}

// In-memory server-side storage for serverless runtime warm instances
const globalStore = global as unknown as {
  __arwani_transactions?: TransactionRecord[];
  __arwani_webhooks?: WebhookLog[];
};

if (!globalStore.__arwani_transactions) {
  globalStore.__arwani_transactions = [];
}

if (!globalStore.__arwani_webhooks) {
  globalStore.__arwani_webhooks = [];
}

// State machine transaksi. SUCCESS, FAILED, dan EXPIRED bersifat terminal:
// tidak ada transisi keluar, sehingga replay tidak bisa menghidupkan lagi
// order yang sudah selesai.
const ALLOWED_TRANSITIONS: Record<TransactionStatus, TransactionStatus[]> = {
  PENDING: ["PAID", "PROCESSING", "SUCCESS", "FAILED", "EXPIRED"],
  PAID: ["PROCESSING", "SUCCESS", "FAILED"],
  PROCESSING: ["SUCCESS", "FAILED"],
  SUCCESS: [],
  FAILED: [],
  EXPIRED: [],
};

export function saveTransaction(tx: TransactionRecord): void {
  const list = globalStore.__arwani_transactions || [];
  const idx = list.findIndex((item) => item.refid === tx.refid);
  if (idx > -1) {
    // Refid yang sudah ada tidak pernah ditimpa record baru.
    return;
  }
  list.unshift(tx);
  if (list.length > 300) list.pop();
  globalStore.__arwani_transactions = list;
}

export function updateTransactionStatus(
  refid: string,
  status: TransactionStatus,
  statusLabel: string,
  sn?: string,
  message?: string
): TransactionRecord | null {
  const list = globalStore.__arwani_transactions || [];
  const idx = list.findIndex((item) => item.refid.toLowerCase() === refid.toLowerCase());
  if (idx === -1) return null;

  const current = list[idx];
  if (current.status === status) return { ...current };
  if (!ALLOWED_TRANSITIONS[current.status].includes(status)) return null;

  const updated: TransactionRecord = {
    ...current,
    status,
    statusLabel,
    sn: sn || current.sn,
    message: message || current.message,
    updatedAt: new Date().toISOString(),
  };
  list[idx] = updated;
  globalStore.__arwani_transactions = list;
  return { ...updated };
}

/**
 * Klaim atomik untuk fulfillment: hanya pemanggil pertama yang berhasil
 * memindahkan order PENDING yang belum kedaluwarsa ke PAID. Replay atau
 * webhook duplikat menerima claimed=false dan tidak boleh purchase lagi.
 * Cek-dan-ubah berjalan sinkron tanpa await di tengah.
 */
export function claimTransactionForFulfillment(refid: string): {
  claimed: boolean;
  transaction: TransactionRecord | null;
} {
  const list = globalStore.__arwani_transactions || [];
  const idx = list.findIndex((item) => item.refid.toLowerCase() === refid.toLowerCase());
  if (idx === -1) return { claimed: false, transaction: null };

  const current = list[idx];
  if (current.status !== "PENDING") {
    return { claimed: false, transaction: { ...current } };
  }
  if (new Date(current.expiredAt).getTime() <= Date.now()) {
    const expired: TransactionRecord = {
      ...current,
      status: "EXPIRED",
      statusLabel: "Kedaluwarsa",
      message: "Batas waktu pembayaran telah berakhir.",
      updatedAt: new Date().toISOString(),
    };
    list[idx] = expired;
    globalStore.__arwani_transactions = list;
    return { claimed: false, transaction: { ...expired } };
  }

  const claimedTx: TransactionRecord = {
    ...current,
    status: "PAID",
    statusLabel: "Pembayaran Terverifikasi",
    updatedAt: new Date().toISOString(),
  };
  list[idx] = claimedTx;
  globalStore.__arwani_transactions = list;
  return { claimed: true, transaction: { ...claimedTx } };
}

/**
 * Lepas klaim fulfillment kembali ke PENDING. Dipakai bila verifikasi ke
 * provider belum memberi jawaban final (masih diproses, rate limit, atau
 * jaringan gagal), supaya webhook/cek berikutnya bisa mencoba lagi.
 * Hanya order PAID hasil klaim yang bisa dilepas; status terminal dan
 * PROCESSING tidak disentuh.
 */
export function releaseFulfillmentClaim(refid: string): TransactionRecord | null {
  const list = globalStore.__arwani_transactions || [];
  const idx = list.findIndex((item) => item.refid.toLowerCase() === refid.toLowerCase());
  if (idx === -1) return null;

  const current = list[idx];
  if (current.status !== "PAID") return { ...current };

  const released: TransactionRecord = {
    ...current,
    status: "PENDING",
    statusLabel: "Menunggu Pembayaran",
    updatedAt: new Date().toISOString(),
  };
  list[idx] = released;
  globalStore.__arwani_transactions = list;
  return { ...released };
}

export function getTransactions(): TransactionRecord[] {
  return (globalStore.__arwani_transactions || []).map((tx) => ({ ...tx }));
}

export function findTransaction(refid: string): TransactionRecord | undefined {
  const tx = (globalStore.__arwani_transactions || []).find(
    (item) => item.refid.toLowerCase() === refid.toLowerCase()
  );
  return tx ? { ...tx } : undefined;
}

export function logWebhook(entry: Omit<WebhookLog, "id" | "receivedAt">): WebhookLog {
  const log: WebhookLog = {
    id: `WH-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    receivedAt: new Date().toISOString(),
    ...entry,
  };
  const list = globalStore.__arwani_webhooks || [];
  list.unshift(log);
  if (list.length > 150) list.pop();
  globalStore.__arwani_webhooks = list;
  return log;
}

export function getWebhookLogs(): WebhookLog[] {
  return globalStore.__arwani_webhooks || [];
}
