// Deterministic PII redaction shield applied before saving sources or sending text to AI.
// Masks emails, IBANs, payment card numbers, labeled tax/NIF numbers, and phone numbers
// while preserving business dates, turnaround times, prices, and spreadsheet structure.

export type RedactionResult = {
  text: string;
  total: number;
  counts: {
    email: number;
    iban: number;
    card: number;
    taxId: number;
    phone: number;
  };
};

const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const IBAN_RE = /\b[A-Z]{2}\d{2}(?:[ -]?[A-Z0-9]{4}){3,7}(?:[ -]?[A-Z0-9]{1,4})?\b/g;
const CARD_RE = /\b(?:\d[ -]?){15,16}\b/g;
const TAX_ID_RE = /\b(NIF|NIPC|VAT|Tax\s*ID|Contribuinte)\s*[:#-]?\s*(?:PT\s*)?\d{8,11}\b/gi;
// Matches international numbers (+351 912 345 678) or Portuguese 9-digit mobile/landline numbers (91/92/93/96/2x).
const PHONE_RE = /(?<!\w)(?:\+\d{1,3}[\s.-]?(?:\(?\d{1,4}\)?[\s.-]?){2,4}\d{2,4}|\b(?:9[1236]\d|2[1-9]\d)[\s.-]?\d{3}[\s.-]?\d{3}\b)(?!\w)/g;

export function redactPii(input: string): RedactionResult {
  const counts = { email: 0, iban: 0, card: 0, taxId: 0, phone: 0 };
  let text = input;

  text = text.replace(EMAIL_RE, () => {
    counts.email++;
    return "[REDACTED_EMAIL]";
  });
  text = text.replace(IBAN_RE, () => {
    counts.iban++;
    return "[REDACTED_IBAN]";
  });
  text = text.replace(TAX_ID_RE, (_m, label: string) => {
    counts.taxId++;
    return `${label}: [REDACTED_TAX_ID]`;
  });
  text = text.replace(CARD_RE, (match) => {
    const digits = match.replace(/\D/g, "");
    if (digits.length < 15 || digits.length > 16) return match;
    counts.card++;
    return "[REDACTED_CARD]";
  });
  text = text.replace(PHONE_RE, (match) => {
    const digits = match.replace(/\D/g, "");
    if (digits.length < 9 || digits.length > 15) return match;
    counts.phone++;
    return "[REDACTED_PHONE]";
  });

  const total = counts.email + counts.iban + counts.card + counts.taxId + counts.phone;
  return { text, total, counts };
}

export function countRedactions(text: string): number {
  const matches = text.match(/\[REDACTED_(?:EMAIL|IBAN|CARD|TAX_ID|PHONE)\]/g);
  return matches ? matches.length : 0;
}
