/**
 * Evidence-based business-document validation.
 *
 * Extracted from the upload flow so it can be unit tested: the previous inline
 * check rejected any document whose OCR text merely contained a substring such
 * as "paper", "study", "article" or "college", which threw away legitimate
 * certificates (for example a business address on "College Road").
 *
 * The decision is now driven by the structured identifiers the OCR pipeline
 * extracts, with keyword scoring only as a fallback.
 */

export interface ExtractedField {
  key: string;
  value: string;
  confidence?: number;
}

/** A single verified government or registration identifier is conclusive. */
const STRONG_IDENTIFIERS = [
  'gstin',
  'pan',
  'udyam_number',
  'fssai_license',
  'license_number',
  'bank_account',
  'ifsc_code',
];

/** Secondary signals that a document is a business record. */
const BUSINESS_FIELDS = [
  'business_name',
  'enterprise_type',
  'incorporation_date',
  'address',
  'major_activity',
  'pincode',
];

const BUSINESS_CONTENT_KEYWORDS = [
  'gstin', 'gst', 'pan', 'udyam', 'fssai', 'licence', 'license', 'registration',
  'certificate', 'business', 'enterprise', 'proprietor', 'company',
  'incorporation', 'trade', 'commercial', 'taxpayer', 'tin',
];

/** Unambiguous academic markers: two or more of these means it is not a business document. */
const STRONG_ACADEMIC_WORDS = [
  'thesis', 'dissertation', 'bibliography', 'methodology', 'abstract', 'research',
  'journal', 'literature', 'citation', 'student', 'university', 'faculty', 'professor',
];

/** Ambiguous words that appear inside real business documents and never suffice on their own. */
const CONTEXTUAL_ACADEMIC_WORDS = [
  'paper', 'article', 'review', 'study', 'college', 'department', 'author',
  'references', 'conclusion',
];

export type DocumentVerdict =
  | { accepted: true; reason: 'strong-identifier' | 'business-fields' | 'business-content' | 'field-count'; evidence: string[] }
  | { accepted: false; reason: 'academic-document' | 'no-business-information'; evidence: string[] };

/** Word-boundary match, so "colleges" or an address fragment does not count. */
function hasWord(textLower: string, word: string): boolean {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`).test(textLower);
}

export function validateBusinessDocument(
  text: string,
  fields: ExtractedField[]
): DocumentVerdict {
  const textLower = (text || '').toLowerCase();
  const fieldKeys = new Set(
    (fields || [])
      .map(f => String(f?.key ?? '').toLowerCase().trim())
      .filter(Boolean)
  );

  const hasStrongIdentifier = STRONG_IDENTIFIERS.some(key => fieldKeys.has(key));
  const businessFieldCount = BUSINESS_FIELDS.filter(key => fieldKeys.has(key)).length;
  const businessMatches = BUSINESS_CONTENT_KEYWORDS.filter(word => hasWord(textLower, word));
  const strongAcademic = STRONG_ACADEMIC_WORDS.filter(word => hasWord(textLower, word));
  const contextualAcademic = CONTEXTUAL_ACADEMIC_WORDS.filter(word => hasWord(textLower, word));

  // Reject as academic only with real academic evidence AND no business signal
  // whatsoever. One contextual word never rejects a document.
  const isClearlyAcademic = strongAcademic.length >= 2 &&
    !hasStrongIdentifier &&
    businessFieldCount === 0 &&
    businessMatches.length === 0;

  if (isClearlyAcademic) {
    return {
      accepted: false,
      reason: 'academic-document',
      evidence: [...strongAcademic, ...contextualAcademic].slice(0, 5),
    };
  }

  if (hasStrongIdentifier) {
    return {
      accepted: true,
      reason: 'strong-identifier',
      evidence: STRONG_IDENTIFIERS.filter(key => fieldKeys.has(key)),
    };
  }

  if (businessFieldCount >= 1) {
    return {
      accepted: true,
      reason: 'business-fields',
      evidence: BUSINESS_FIELDS.filter(key => fieldKeys.has(key)),
    };
  }

  if (businessMatches.length >= 2) {
    return { accepted: true, reason: 'business-content', evidence: businessMatches };
  }

  if ((fields?.length ?? 0) >= 3) {
    return {
      accepted: true,
      reason: 'field-count',
      evidence: Array.from(fieldKeys).slice(0, 5),
    };
  }

  return {
    accepted: false,
    reason: 'no-business-information',
    evidence: [...strongAcademic, ...contextualAcademic].slice(0, 5),
  };
}
