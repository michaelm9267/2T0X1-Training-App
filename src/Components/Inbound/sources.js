/* Where the supply references live now. In September 2025 AFH 23-123 Volume 2, Parts 1-4, became Appendices 12-15 of the
   ILS-S User's Manual with the same chapter, paragraph and table numbers (checked against the 15 Sep 2025 appendices).
   Volume 1's tables are not in Appendix 11 (it points to an Appendix 8 glossary), so Volume 1 citations stay as they are. */
export const APPENDIX = { 1: 12, 2: 13, 3: 14, 4: 15 };

const OLD_PART = /AFH ?23-123,? ?(?:\(8 AUGUST 2013\),? ?)?(?:Vol(?:ume)?\.?|V) ?2,? ?(?:Pt\.?|P|Part) ?([1-4])\b/gi;

/* "AFH 23-123 Vol 2 Pt 2, Table 4.10" -> "ILS-S User's Manual App 13 (was AFH 23-123 V2 Pt 2), Table 4.10". */
export function modernCite(s) {
  return String(s || '').replace(OLD_PART, (_, n) => `ILS-S User's Manual App ${APPENDIX[n]} (was AFH 23-123 V2 Pt ${n})`);
}

/* Short form for code comments and footers. */
export const app = n => `ILS-S User's Manual App ${APPENDIX[n]}`;
