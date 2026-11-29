// reads a receipt photo's text (from ocr) and pulls out what we need:
// the bill before tax and tip, and something unique so the receipt can't earn twice

export type ReceiptRead = {
  bill: number | null; // what points are based on: subtotal if we find one, else total
  subtotal: number | null;
  total: number | null;
  key: string | null; // receipt number + date + time + total, or null if we can't tell receipts apart
  number: string | null;
};

const MONEY = /\$?\s?(\d{1,4}(?:,\d{3})*[.,]\d{2})(?!\d)/g;
const toNum = (s: string) => Number(s.replace(/,(?=\d{3}\b)/g, "").replace(",", "."));
const lastMoney = (line: string) => {
  const all = [...line.matchAll(MONEY)].map((m) => toNum(m[1]));
  return all.length ? all[all.length - 1] : null;
};

export function parseReceipt(text: string): ReceiptRead {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let subtotal: number | null = null;
  let total: number | null = null;

  for (const line of lines) {
    const l = line.toLowerCase().replace(/\s+/g, " ");
    if (/sub ?-?total/.test(l)) {
      subtotal = lastMoney(line) ?? subtotal;
    } else if (/\b(grand total|total due|amount due|balance due|total)\b/.test(l) && !/(tax|tip|gratuity|savings|discount|items?)/.test(l)) {
      // later "total" lines (grand total) win over earlier ones
      total = lastMoney(line) ?? total;
    }
  }

  // no labels at all? the biggest amount on the receipt is almost always the total
  if (total === null && subtotal === null) {
    const amounts = lines.flatMap((l) => [...l.matchAll(MONEY)].map((m) => toNum(m[1]))).filter((n) => n > 0 && n < 5000);
    if (amounts.length) total = Math.max(...amounts);
  }

  const joined = lines.join(" ");
  const number =
    joined.match(/\b(?:check|chk|order|ord|receipt|rcpt|ticket|tkt|trans(?:action)?|invoice|inv|bill)\s*(?:no\.?|number|num|#)?\s*[:#]?\s*([A-Z0-9][A-Z0-9-]{1,15})/i)?.[1]?.toUpperCase() ?? null;
  const date = joined.match(/\b(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4})\b/)?.[1] ?? null;
  const time = joined.match(/\b(\d{1,2}:\d{2}(?::\d{2})?\s?(?:[AP]M)?)\b/i)?.[1]?.replace(/\s/g, "").toUpperCase() ?? null;

  const bill = subtotal ?? total;
  // only trust the key when there's enough on it to tell two receipts apart
  const parts = [number, date, time, bill?.toFixed(2)].filter(Boolean) as string[];
  const key = (number && parts.length >= 2) || (date && time && bill) ? parts.join("|") : null;

  return { bill: bill && bill > 0 ? Math.round(bill * 100) / 100 : null, subtotal, total, key, number };
}
