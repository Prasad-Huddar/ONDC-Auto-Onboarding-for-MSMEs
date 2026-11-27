import { describe, it, expect } from 'vitest';
import { validateBusinessDocument, type ExtractedField } from './documentValidation';

const f = (key: string, value = 'x'): ExtractedField => ({ key, value });

describe('validateBusinessDocument', () => {
  describe('regression: valid business documents must not be flagged as fake', () => {
    it('accepts a Udyam certificate whose address sits on College Road', () => {
      const text = `
        UDYAM REGISTRATION CERTIFICATE
        Name of Enterprise: Spicy Delight Kitchen & Catering Services
        Plant/Office Address: 45-B, College Road Market, New Delhi - 110003
        Enterprise Type: Micro
        GSTIN: 07ABCDE1234F1Z9
      `;
      const verdict = validateBusinessDocument(text, [
        f('gstin', '07ABCDE1234F1Z9'),
        f('business_name', 'Spicy Delight Kitchen & Catering Services'),
        f('enterprise_type', 'Micro'),
      ]);
      expect(verdict.accepted).toBe(true);
    });

    it('accepts a GST certificate for a company whose name contains "Paper"', () => {
      const text = 'PAPER TRADING COMPANY GST REGISTRATION CERTIFICATE GSTIN 27AAAAA0000A1Z5';
      const verdict = validateBusinessDocument(text, [f('gstin', '27AAAAA0000A1Z5')]);
      expect(verdict.accepted).toBe(true);
      expect(verdict.reason).toBe('strong-identifier');
    });

    it('accepts a business document mentioning a single ambiguous word', () => {
      const text = 'Trade licence for a study of market demand, issued to Sharma Enterprises';
      const verdict = validateBusinessDocument(text, [f('business_name', 'Sharma Enterprises')]);
      expect(verdict.accepted).toBe(true);
    });

    it('accepts a document identified only by its Udyam number', () => {
      const verdict = validateBusinessDocument('MSME REGISTRATION', [
        f('udyam_number', 'UDYAM-DL-02-0012345'),
      ]);
      expect(verdict.accepted).toBe(true);
    });

    it('accepts a document identified only by an IFSC/bank row', () => {
      const verdict = validateBusinessDocument('BANK DETAILS', [
        f('ifsc_code', 'HDFC0000032'),
        f('bank_account', '50100123456789'),
      ]);
      expect(verdict.accepted).toBe(true);
    });
  });

  describe('genuine non-business documents are still rejected', () => {
    it('rejects an academic thesis', () => {
      const text = `
        A THESIS SUBMITTED IN PARTIAL FULFILMENT
        Abstract. Literature review and methodology are described.
        Department of Computer Science, University of Delhi.
        References and bibliography follow.
      `;
      const verdict = validateBusinessDocument(text, []);
      expect(verdict.accepted).toBe(false);
      expect(verdict.reason).toBe('academic-document');
    });

    it('rejects an empty/blank upload', () => {
      const verdict = validateBusinessDocument('', []);
      expect(verdict.accepted).toBe(false);
      expect(verdict.reason).toBe('no-business-information');
    });

    it('rejects a photo with no recognisable content', () => {
      const verdict = validateBusinessDocument('asdf qwer zxcv', []);
      expect(verdict.accepted).toBe(false);
    });
  });

  describe('edge cases', () => {
    it('does not reject on a single contextual academic word', () => {
      const text = 'Certificate of registration for a college canteen vendor';
      const verdict = validateBusinessDocument(text, [f('business_name', 'Campus Foods')]);
      expect(verdict.accepted).toBe(true);
    });

    it('does not treat a substring as a word (e.g. "paperclip")', () => {
      const verdict = validateBusinessDocument('paperclip manufacturer certificate', []);
      expect(verdict.accepted).toBe(false);
    });

    it('accepts on two agreeing business keywords without fields', () => {
      const verdict = validateBusinessDocument('business registration certificate', []);
      expect(verdict.accepted).toBe(true);
      expect(verdict.reason).toBe('business-content');
    });

    it('prefers a strong identifier even when academic words are present', () => {
      const text = 'Research methodology appendix attached to the GST registration certificate';
      const verdict = validateBusinessDocument(text, [f('gstin', '27AAAAA0000A1Z5')]);
      expect(verdict.accepted).toBe(true);
    });

    it('handles missing or malformed input without throwing', () => {
      expect(() => validateBusinessDocument(undefined as any, undefined as any)).not.toThrow();
      expect(validateBusinessDocument(undefined as any, undefined as any).accepted).toBe(false);
      expect(() => validateBusinessDocument('gst', [null as any, { key: '', value: '' }])).not.toThrow();
    });
  });
});
