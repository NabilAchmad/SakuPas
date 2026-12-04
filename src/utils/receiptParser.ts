import { TransactionType } from '../types/finance';

export interface ParsedReceipt {
  ewalletLabel: string;
  type: TransactionType;
  amount: number;
  note: string;
  categoryId: string;
  confidence: 'high' | 'medium' | 'low';
}

const PROMO_BLOCKLIST = [
  'promo',
  'diskon',
  'voucher',
  'klaim',
  'serbu',
  'gratis ongkir',
  'flash sale',
  's/d',
  'hingga',
  'cek sekarang',
  'jangan lewatkan',
  'spesial',
  'penawaran',
  'kupon',
  'shopee live',
  'shopee video',
  'koin',
  'undian',
  'hadiah',
  'pinjaman',
  'paylater',
  'ajak teman',
  'cashback hingga',
  'cashback s/d',
  'yuk',
  'buruan',
  'beli sekarang',
  'beli di',
  'nikmati',
  'dapatkan',
  'hanya hari ini',
  'terbatas',
  'eksklusif',
  'borong',
  'checkout',
  'keranjang',
  'jangan sampai',
];

const TX_KEYWORDS = [
  'berhasil',
  'sukses',
  'pembayaran',
  'dibayar',
  'transfer',
  'kirim uang',
  'terima uang',
  'menerima',
  'diterima',
  'uang masuk',
  'dana masuk',
  'saldo masuk',
  'top up',
  'isi saldo',
  'qris',
  'mutasi',
  'debit',
  'kredit',
];

/**
 * Filters out promotional/ad notifications from e-wallets and banks,
 * allowing only genuine incoming/outgoing money notifications.
 */
export function isGenuineTransactionNotification(rawText: string): boolean {
  const lower = rawText.trim().toLowerCase();
  if (!lower) return false;
  if (PROMO_BLOCKLIST.some((word) => lower.includes(word))) return false;
  if (!TX_KEYWORDS.some((word) => lower.includes(word))) return false;
  return /(?:rp\.?\s*|idr\s*)\d+/i.test(lower);
}

export const SAMPLE_RECEIPT_TEXTS = [
  {
    label: 'ShopeePay',
    text: 'ShopeePay\nPembayaran Berhasil\nTotal Pembayaran Rp 38.500\nMerchant: Kopi Kenangan',
  },
  {
    label: 'DANA',
    text: 'DANA\nTransaksi Berhasil!\nKirim Uang ke Warung Mbak Yanti\nTotal Bayar Rp24.000',
  },
  {
    label: 'GoPay / OVO / QRIS',
    text: 'GoPay\nPembayaran QRIS Berhasil\nRp 15.000 di Indomaret',
  },
];

/**
 * Parses Indonesian e-wallet receipt/notification text from ANY e-wallet
 * (ShopeePay, DANA, GoPay, OVO, LinkAja, QRIS) into a single unified transaction.
 */
export function parseReceiptText(rawText: string): ParsedReceipt {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  let ewalletLabel = 'E-Wallet';
  if (lower.includes('shopeepay') || lower.includes('shopee')) ewalletLabel = 'ShopeePay';
  else if (lower.includes('dana')) ewalletLabel = 'DANA';
  else if (lower.includes('gopay')) ewalletLabel = 'GoPay';
  else if (lower.includes('ovo')) ewalletLabel = 'OVO';
  else if (lower.includes('linkaja')) ewalletLabel = 'LinkAja';
  else if (lower.includes('qris')) ewalletLabel = 'QRIS';

  let type: TransactionType = 'expense';
  if (
    lower.includes('menerima') ||
    lower.includes('diterima') ||
    lower.includes('uang masuk') ||
    lower.includes('dana masuk') ||
    lower.includes('saldo masuk') ||
    lower.includes('transfer masuk') ||
    lower.includes('berhasil masuk') ||
    lower.includes('cashback') ||
    lower.includes('gaji') ||
    lower.includes('top up') ||
    lower.includes('isi saldo')
  ) {
    type = 'income';
  }

  const amountMatches = [...text.matchAll(/(?:rp\.?\s*|idr\s*)(\d{1,3}(?:[.,]\d{3})+|\d+)/gi)];
  let amount = 0;
  for (const match of amountMatches) {
    const digits = match[1].replace(/[.,]/g, '');
    const parsed = parseInt(digits, 10);
    if (!Number.isNaN(parsed) && parsed > amount) {
      amount = parsed;
    }
  }

  if (amount === 0) {
    const plainNumbers = [...text.matchAll(/\b(\d{1,3}(?:[.,]\d{3})+|\d{4,})\b/g)];
    for (const m of plainNumbers) {
      const parsed = parseInt(m[1].replace(/[.,]/g, ''), 10);
      if (!Number.isNaN(parsed) && parsed > amount) {
        amount = parsed;
      }
    }
  }

  let note = '';
  const merchantMatch = text.match(/(?:merchant|toko|ke|penerima|tujuan|di)\s*[:\-]?\s*([^\n]+)/i);
  if (merchantMatch && merchantMatch[1]) {
    note = merchantMatch[1].trim().slice(0, 48);
  } else {
    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 2 && !/^rp/i.test(l));
    note = (lines[1] ?? lines[0] ?? `Transaksi ${ewalletLabel}`).slice(0, 48);
  }

  let categoryId = 'shopping';
  if (type === 'income') {
    categoryId = 'salary';
  } else if (/(kopi|cafe|starbucks|kenangan|janji jiwa|boba|jajan|snack)/i.test(lower)) {
    categoryId = 'snack';
  } else if (/(resto|warung|makan|minum|gofood|shopeefood|grabfood|ayam|bakso|nasi)/i.test(lower)) {
    categoryId = 'food';
  } else if (/(gojek|grab|bensin|parkir|tol|kereta|ojek|transport)/i.test(lower)) {
    categoryId = 'transport';
  } else if (/(pulsa|paket data|listrik|pln|pdam|wifi|tagihan|internet)/i.test(lower)) {
    categoryId = 'bills';
  } else if (/(indomaret|alfamart|supermarket|mart)/i.test(lower)) {
    categoryId = 'shopping';
  }

  const confidence: ParsedReceipt['confidence'] =
    amount > 0 && note.length > 0 ? 'high' : amount > 0 ? 'medium' : 'low';

  return {
    ewalletLabel,
    type,
    amount,
    note,
    categoryId,
    confidence,
  };
}

/**
 * Sends a base64 receipt screenshot to OCR.space (Engine 2) and parses the
 * extracted text into structured transaction fields.
 */
export async function scanReceiptImageBase64(
  base64: string,
  mimeType = 'image/jpeg'
): Promise<{ rawText: string; parsed: ParsedReceipt }> {
  const formData = new FormData();
  formData.append('base64Image', `data:${mimeType};base64,${base64}`);
  formData.append('language', 'eng');
  formData.append('OCREngine', '2');
  formData.append('scale', 'true');

  const response = await fetch('https://api.ocr.space/parse/image', {
    method: 'POST',
    headers: {
      apikey: 'helloworld',
    },
    body: formData,
  });

  if (!response.ok) {
    throw new Error(`OCR request failed (${response.status})`);
  }

  const json = await response.json();
  if (json.IsErroredOnProcessing) {
    throw new Error(json.ErrorMessage?.[0] ?? 'Gagal membaca teks dari gambar.');
  }

  const rawText: string = json?.ParsedResults?.[0]?.ParsedText ?? '';
  if (!rawText.trim()) {
    throw new Error('Tidak ada teks yang terbaca di screenshot.');
  }

  return {
    rawText,
    parsed: parseReceiptText(rawText),
  };
}
