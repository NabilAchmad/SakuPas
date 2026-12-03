import { TransactionType } from '../types/finance';

export interface ParsedReceipt {
  walletId: string;
  type: TransactionType;
  amount: number;
  note: string;
  categoryId: string;
  confidence: 'high' | 'medium' | 'low';
}

export const SAMPLE_RECEIPT_TEXTS = [
  {
    label: 'Struk ShopeePay',
    text: 'ShopeePay\nPembayaran Berhasil\nTotal Pembayaran Rp 38.500\nMerchant: Kopi Kenangan\nMetode: ShopeePay',
  },
  {
    label: 'Struk DANA',
    text: 'DANA\nTransaksi Berhasil!\nKirim Uang ke Warung Mbak Yanti\nTotal Bayar Rp24.000\nVia Saldo DANA',
  },
  {
    label: 'Top-Up DANA',
    text: 'Top Up Saldo DANA Berhasil\nNominal Rp 200.000\nSumber Dana: Transfer Bank BCA',
  },
];

/**
 * Parses Indonesian e-wallet receipt/notification text (ShopeePay, DANA, QRIS, Bank)
 * into structured transaction fields.
 */
export function parseReceiptText(rawText: string): ParsedReceipt {
  const text = rawText.trim();
  const lower = text.toLowerCase();

  // 1. Detect wallet
  let walletId = 'dana';
  if (lower.includes('shopeepay') || lower.includes('shopee')) {
    walletId = 'shopeepay';
  } else if (lower.includes('dana')) {
    walletId = 'dana';
  } else if (lower.includes('bca') || lower.includes('mandiri') || lower.includes('bri') || lower.includes('bni') || lower.includes('bank')) {
    walletId = 'bank';
  } else if (lower.includes('tunai') || lower.includes('cash')) {
    walletId = 'cash';
  }

  // 2. Detect transaction type
  let type: TransactionType = 'expense';
  if (lower.includes('top up') || lower.includes('top-up') || lower.includes('isi saldo')) {
    type = 'transfer';
  } else if (
    lower.includes('menerima') ||
    lower.includes('uang masuk') ||
    lower.includes('cashback') ||
    lower.includes('gaji')
  ) {
    type = 'income';
  }

  // 3. Extract largest Rp amount (usually the total payment)
  const amountMatches = [...text.matchAll(/(?:rp\.?\s*|idr\s*)(\d{1,3}(?:[.,]\d{3})+|\d+)/gi)];
  let amount = 0;
  for (const match of amountMatches) {
    const digits = match[1].replace(/[.,]/g, '');
    const parsed = parseInt(digits, 10);
    if (!Number.isNaN(parsed) && parsed > amount) {
      amount = parsed;
    }
  }

  // Fallback: standalone large number >= 1000
  if (amount === 0) {
    const plainNumbers = [...text.matchAll(/\b(\d{1,3}(?:[.,]\d{3})+|\d{4,})\b/g)];
    for (const m of plainNumbers) {
      const parsed = parseInt(m[1].replace(/[.,]/g, ''), 10);
      if (!Number.isNaN(parsed) && parsed > amount) {
        amount = parsed;
      }
    }
  }

  // 4. Extract merchant / note
  let note = '';
  const merchantMatch = text.match(/(?:merchant|toko|ke|penerima|tujuan)\s*[:\-]?\s*([^\n]+)/i);
  if (merchantMatch && merchantMatch[1]) {
    note = merchantMatch[1].trim().slice(0, 48);
  } else {
    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 2 && !/^rp/i.test(l));
    note = (lines[1] ?? lines[0] ?? 'Transaksi E-Wallet').slice(0, 48);
  }

  // 5. Guess category
  let categoryId = 'shopping';
  if (type === 'transfer') {
    categoryId = 'transfer';
  } else if (type === 'income') {
    categoryId = 'salary';
  } else if (/(kopi|cafe|resto|warung|makan|minum|gofood|shopeefood|grabfood|ayam|bakso)/i.test(lower)) {
    categoryId = 'food';
  } else if (/(gojek|grab|bensin|parkir|tol|kereta|ojek|transport)/i.test(lower)) {
    categoryId = 'transport';
  } else if (/(pulsa|paket data|listrik|pln|pdam|wifi|tagihan|internet)/i.test(lower)) {
    categoryId = 'bills';
  } else if (/(indomaret|alfamart|supermarket|mart)/i.test(lower)) {
    categoryId = 'groceries';
  }

  const confidence: ParsedReceipt['confidence'] =
    amount > 0 && note.length > 0 ? 'high' : amount > 0 ? 'medium' : 'low';

  return {
    walletId,
    type,
    amount,
    note,
    categoryId,
    confidence,
  };
}
