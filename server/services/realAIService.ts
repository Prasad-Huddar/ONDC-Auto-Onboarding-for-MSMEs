import * as mobilenet from '@tensorflow-models/mobilenet';
// @ts-ignore
import * as tf from '@tensorflow/tfjs';
import sharp from 'sharp';
import { v4 as uuidv4 } from 'uuid';
import os from 'os';
import path from 'path';
import { spawn } from 'child_process';
import { existsSync } from 'fs';
import fs from 'fs/promises';
import { fileURLToPath } from 'url';
import pdfParse from 'pdf-parse';
import { documentValidationService } from './documentValidationService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Robust OCR and Document Extraction using PaddleOCR (PP-OCRv5) + pypdfium2 + Vision AI fallback
 */
const NON_NAME_LINES = [
    'field content', 'particulars', 'sl no', 'sl no.', 's no', 'serial number',
    'document type', 'page no', 'page number', 'date', 'seal', 'signature',
    'name of enterprise', 'business name', 'trade name', 'legal name', 'form details',
    'government of india', 'income tax department', 'ministry of micro',
    'goods and services tax', 'certificate of registration', 'form gst reg',
    'registration certificate', 'food safety and standards',
];

const NAME_LABELS = [
    'legal name of business', 'name of enterprise', 'name of business', 'name of firm', 'name of company',
    'business name', 'trade name', 'legal name', 'name of proprietor',
    'name of manufacturer', 'name of supplier', 'name of vendor', 'firm name',
    'name of establishment', 'fbo name', 'registered name',
];

const COMPANY_SUFFIX = /\b(LIMITED|LTD\.?|PRIVATE|PVT\.?|INCORPORATED|INC\.?|LLP|ENTERPRISES?|TRADING|INDUSTRIES|COMPANY|CO\.?|SOLUTIONS|SERVICES|TRADERS|STORES|FOODS|EXPORTS|IMPORTS)\b/;

export function extractBusinessName(rawText: string): string {
    const lines = (rawText || '')
        .split('\n')
        .map(l => l.trim())
        .filter(l => l.length > 2);

    if (lines.length === 0) return 'Unknown Business';

    const isJunk = (value: string) => {
        const norm = value.toLowerCase().replace(/[^a-z0-9. ]/g, '').trim();
        if (!norm || norm.length < 3) return true;
        if (NON_NAME_LINES.some(j => norm === j || norm.startsWith(j))) return true;
        if (/^\d{1,4}$/.test(norm)) return true;
        return NAME_LABELS.some(l => norm === l);
    };

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const lower = line.toLowerCase();

        for (const label of NAME_LABELS) {
            const at = lower.indexOf(label);
            if (at === -1) continue;

            const after = line.slice(at + label.length).replace(/^[\s:.\-–—]+/, '').trim();
            if (after.length >= 3 && !isJunk(after)) return cleanName(after);

            for (let j = i + 1; j < Math.min(i + 4, lines.length); j++) {
                const candidate = lines[j];
                if (!candidate) continue;
                if (NAME_LABELS.some(l => candidate.toLowerCase().startsWith(l))) break;
                if (isJunk(candidate)) continue;
                if (candidate.length >= 3) return cleanName(candidate);
            }
            break;
        }
    }

    for (const line of lines) {
        if (isJunk(line)) continue;
        if (COMPANY_SUFFIX.test(line.toUpperCase())) {
            return cleanName(line);
        }
    }

    return 'Unknown Business';
}

function cleanName(value: string): string {
    return value
        .replace(/["'“”‘’]/g, ' ')
        .replace(/\s+/g, ' ')
        .replace(/[,;:\-]+\s*$/, '')
        .trim()
        .slice(0, 140);
}

/** Fix common OCR letter/digit confusions in structured Indian IDs. */
function normalizeDigits(str: string): string {
    return str
        .replace(/[OoQq]/g, '0')
        .replace(/[IiLl|]/g, '1')
        .replace(/[Zz]/g, '2')
        .replace(/[Ss]/g, '5')
        .replace(/[Bb]/g, '8');
}

function normalizeLetters(str: string): string {
    return str
        .replace(/0/g, 'O')
        .replace(/1/g, 'I')
        .replace(/5/g, 'S')
        .replace(/8/g, 'B')
        .replace(/2/g, 'Z');
}

function repairGstin(raw: string): { value: string; autoCorrected: boolean } | null {
    const compact = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (compact.length !== 15) return null;
    const fixed =
        normalizeDigits(compact.slice(0, 2)) +
        normalizeLetters(compact.slice(2, 7)) +
        normalizeDigits(compact.slice(7, 11)) +
        normalizeLetters(compact.slice(11, 12)) +
        compact.slice(12, 13) +
        'Z' +
        compact.slice(14, 15);
    if (/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(fixed)) {
        return { value: fixed, autoCorrected: fixed !== raw.trim().toUpperCase() };
    }
    return null;
}

function repairPan(raw: string): { value: string; autoCorrected: boolean } | null {
    const compact = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (compact.length !== 10) return null;
    const fixed =
        normalizeLetters(compact.slice(0, 5)) +
        normalizeDigits(compact.slice(5, 9)) +
        normalizeLetters(compact.slice(9, 10));
    if (/^[A-Z]{5}\d{4}[A-Z]$/.test(fixed)) {
        return { value: fixed, autoCorrected: fixed !== raw.trim().toUpperCase() };
    }
    return null;
}

function repairIfsc(raw: string): { value: string; autoCorrected: boolean } | null {
    const compact = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (compact.length !== 11) return null;
    const fixed = normalizeLetters(compact.slice(0, 4)) + '0' + compact.slice(5, 11);
    if (/^[A-Z]{4}0[A-Z0-9]{6}$/.test(fixed)) {
        return { value: fixed, autoCorrected: fixed !== raw.trim().toUpperCase() };
    }
    return null;
}

function resolvePython(): string | null {
    const candidates = [
        process.env.PYTHON_PATH,
        path.resolve(__dirname, '../../.venv/Scripts/python.exe'),
        path.resolve(__dirname, '../../.venv/bin/python'),
        path.resolve(__dirname, '../../python/venv/Scripts/python.exe'),
        path.resolve(__dirname, '../../python/venv/bin/python'),
        process.env.PYTHON_BIN || '',
    ].filter(Boolean) as string[];

    for (const candidate of candidates) {
        if (existsSync(candidate)) return candidate;
    }
    return null;
}

async function runPythonScript(scriptName: string, payload: Buffer, timeoutMs: number, extraArgs: string[] = []): Promise<any | null> {
    const python = resolvePython();
    if (!python) return null;

    const script = path.resolve(__dirname, `../../python/${scriptName}`);
    if (!existsSync(script)) return null;

    const tmpDir = path.join(os.tmpdir(), 'ondc-ocr');
    await fs.mkdir(tmpDir, { recursive: true });
    const tmpPath = path.join(tmpDir, `${path.parse(scriptName).name}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.bin`);

    try {
        await fs.writeFile(tmpPath, payload);

        return await new Promise<any | null>((resolve) => {
            let stdout = '';
            let stderr = '';
            let settled = false;
            const done = (value: any | null) => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                resolve(value);
            };

            const proc = spawn(python, [script, '--input', tmpPath, ...extraArgs], { windowsHide: true });

            const timer = setTimeout(() => {
                try { proc.kill(); } catch { /* already exited */ }
                done(null);
            }, timeoutMs);

            proc.stdout.on('data', d => { stdout += d.toString(); });
            proc.stderr.on('data', d => { stderr += d.toString(); });
            proc.on('error', () => done(null));
            proc.on('close', () => {
                const marker = stdout.indexOf('@@');
                if (marker === -1) {
                    const jsonMarker = stdout.indexOf('@@JSON@@');
                    if (jsonMarker !== -1) {
                        try {
                            const parsed = JSON.parse(stdout.slice(jsonMarker + 8).trim());
                            done(Array.isArray(parsed) ? parsed[0] : parsed);
                            return;
                        } catch { /* fall through */ }
                    }
                    const line = stdout.trim().split('\n').filter(Boolean).pop();
                    if (line) {
                        try {
                            const parsed = JSON.parse(line);
                            done(parsed?.success || parsed?.ok ? parsed : null);
                            return;
                        } catch { /* fall through */ }
                    }
                    if (stderr) console.warn(`[LocalAI] ${scriptName} stderr: ${stderr.trim().slice(0, 300)}`);
                    return done(null);
                }
                try {
                    const parsed = JSON.parse(stdout.slice(marker + 2).trim());
                    done(parsed?.success ? parsed : null);
                } catch {
                    done(null);
                }
            });
        });
    } catch {
        return null;
    } finally {
        await fs.unlink(tmpPath).catch(() => { });
    }
}

async function runPdfRecover(fileBuffer: Buffer, timeoutMs = 60000): Promise<string | null> {
    const python = resolvePython();
    if (!python) return null;
    const script = path.resolve(__dirname, '../../python/pdf_recover.py');
    if (!existsSync(script)) return null;

    const tmpDir = path.join(os.tmpdir(), 'ondc-ocr');
    await fs.mkdir(tmpDir, { recursive: true });
    const tmpPath = path.join(tmpDir, `recover-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.pdf`);

    try {
        await fs.writeFile(tmpPath, fileBuffer);
        return await new Promise<string | null>((resolve) => {
            let stdout = '';
            let settled = false;
            const done = (v: string | null) => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                resolve(v);
            };
            const proc = spawn(python, [script, tmpPath], { windowsHide: true });
            const timer = setTimeout(() => { try { proc.kill(); } catch { } done(null); }, timeoutMs);
            proc.stdout.on('data', d => { stdout += d.toString(); });
            proc.on('error', () => done(null));
            proc.on('close', () => {
                const idx = stdout.indexOf('@@JSON@@');
                if (idx === -1) return done(null);
                try {
                    const arr = JSON.parse(stdout.slice(idx + 8).trim());
                    const entry = Array.isArray(arr) ? arr[0] : arr;
                    done(entry?.ok && typeof entry.fullText === 'string' ? entry.fullText : null);
                } catch {
                    done(null);
                }
            });
        });
    } finally {
        await fs.unlink(tmpPath).catch(() => { });
    }
}

export interface OcrLine {
    text: string;
    score: number;
    bbox?: { x1: number; y1: number; x2: number; y2: number };
    page: number;
}

export interface OcrResult {
    engine: string;
    text: string;
    lines: OcrLine[];
    meanScore: number;
    elapsed: number;
}

export async function runPaddleOcr(
    fileBuffer: Buffer,
    _mimeType: string,
    timeoutMs = 180000
): Promise<OcrResult | null> {
    try {
        const res = await runPythonScript('paddle_ocr.py', fileBuffer, timeoutMs);
        if (!res?.success) return null;

        const lines: OcrLine[] = Array.isArray(res.lines)
            ? res.lines.map((l: any) => ({
                text: String(l.text ?? ''),
                score: Number(l.score) || 0,
                bbox: l.bbox ?? undefined,
                page: Number(l.page) || 1,
            })).filter((l: OcrLine) => l.text.trim().length > 0)
            : [];

        const text = typeof res.text === 'string' && res.text.trim()
            ? res.text
            : lines.map(l => l.text).join('\n');

        if (!text.trim() && lines.length === 0) return null;

        return {
            engine: res.engine || 'paddleocr',
            text,
            lines,
            meanScore: Number(res.meanScore) || (lines.length ? lines.reduce((s, l) => s + l.score, 0) / lines.length : 0.9),
            elapsed: Number(res.elapsed) || 0,
        };
    } catch {
        return null;
    }
}

const FIELD_LABELS: Array<{ keys: string[]; field: string; label: string; validate?: RegExp }> = [
    { keys: ['legal name of business', 'legal name', 'registered name'], field: 'legal_name', label: 'Legal Name' },
    { keys: ['trade name', 'name of enterprise', 'name of business', 'business name', 'firm name', 'name of firm', 'name of company', 'name of establishment', 'fbo name', 'shop name'], field: 'business_name', label: 'Name of Enterprise' },
    { keys: ['name of proprietor', 'proprietor name', 'owner name', 'authorized signatory', 'partner name', 'director name'], field: 'owner_name', label: 'Owner / Proprietor Name' },
    { keys: ['gstin', 'gst in', 'gst number', 'gst no', 'registration number gstin', 'goods and services tax'], field: 'gstin', label: 'GSTIN' },
    { keys: ['permanent account number', 'pan of proprietor', 'pan number', 'pan no', 'pan of', 'pan'], field: 'pan', label: 'PAN Number' },
    { keys: ['udyam registration number', 'udyam registration no', 'udyam no', 'udyam number', 'udyam'], field: 'udyam_number', label: 'Udyam Registration No.' },
    { keys: ['fssai license no', 'fssai licence no', 'fssai license', 'fssai licence', 'fssai no', 'fssai number', 'fssai'], field: 'fssai_license', label: 'FSSAI License No.' },
    { keys: ['date of incorporation', 'incorporation date', 'date of registration', 'registration date', 'date of commencement', 'date of issue', 'issued on'], field: 'incorporation_date', label: 'Date of Incorporation' },
    { keys: ['type of enterprise', 'enterprise type', 'constitution of business', 'entity type'], field: 'enterprise_type', label: 'Enterprise Type' },
    { keys: ['major activity', 'nature of business', 'kind of business', 'business activity'], field: 'major_activity', label: 'Major Activity' },
    { keys: ['principal place of business', 'plant/office address', 'plant address', 'office address', 'registered address', 'address of premises', 'address'], field: 'address', label: 'Registered Address' },
    { keys: ['ifsc code', 'ifsc', 'rtgs/neft ifsc'], field: 'ifsc_code', label: 'IFSC Code' },
    { keys: ['bank account number', 'bank account no', 'account number', 'account no', 'a/c no'], field: 'bank_account', label: 'Bank Account Number' },
    { keys: ['bank name', 'name of bank'], field: 'bank_name', label: 'Bank Name' },
    { keys: ['pin code', 'pincode', 'postal code', 'pin'], field: 'pincode', label: 'PIN Code' },
    { keys: ['state/ut', 'state'], field: 'state', label: 'State' },
    { keys: ['city', 'district'], field: 'city', label: 'City' },
    { keys: ['email id', 'email address', 'e-mail', 'email'], field: 'email', label: 'Email Address' },
    { keys: ['mobile number', 'mobile no', 'phone number', 'phone no', 'contact no', 'mobile', 'phone'], field: 'phone', label: 'Phone Number' },
    { keys: ['license number', 'licence number', 'license no', 'registration number', 'certificate number'], field: 'license_number', label: 'License Number' },
];

function labelForm(text: string): string {
    return text
        .toLowerCase()
        .replace(/\s*\([^)]*\)\s*/g, ' ')
        .replace(/[:\s.\-–—]+$/, '')
        .replace(/\s+/g, ' ')
        .trim();
}

function findLabel(text: string): { field: string; label: string; validate?: RegExp } | null {
    const colonIdx = text.indexOf(':');
    const head = colonIdx !== -1 ? text.slice(0, colonIdx) : text;
    const norm = labelForm(head);
    if (!norm) return null;

    for (const entry of FIELD_LABELS) {
        for (const key of entry.keys) {
            if (norm === key || (norm.startsWith(key) && norm.length <= key.length + 6)) {
                return { field: entry.field, label: entry.label, validate: entry.validate };
            }
        }
    }
    return null;
}

function isValueLooking(text: string): boolean {
    const t = text.trim();
    if (t.length < 2 || t.length > 200) return false;
    if (findLabel(t)) return false;
    return !/^\d{1,3}[.)]?$/.test(t);
}

/**
 * Spatial + sequential field extraction from OCR lines (with bounding boxes) and full text.
 */
export function extractFieldsFromLines(lines: OcrLine[], fullText?: string): Record<string, any> {
    const fields: Record<string, any> = {};

    const accept = (field: string, rawValue: string, score: number, autoCorrected = false, originalValue?: string) => {
        let cleaned = cleanName(rawValue);
        if (!cleaned) return false;

        if (field === 'gstin') {
            const rep = repairGstin(cleaned);
            if (!rep) return false;
            cleaned = rep.value;
            autoCorrected = autoCorrected || rep.autoCorrected;
        } else if (field === 'pan') {
            const rep = repairPan(cleaned);
            if (!rep) return false;
            cleaned = rep.value;
            autoCorrected = autoCorrected || rep.autoCorrected;
        } else if (field === 'ifsc_code') {
            const rep = repairIfsc(cleaned);
            if (!rep) return false;
            cleaned = rep.value;
            autoCorrected = autoCorrected || rep.autoCorrected;
        } else if (field === 'udyam_number') {
            const m = cleaned.toUpperCase().match(/UDYAM[-\s]?[A-Z]{2}[-\s]?\d{2}[-\s]?\d{6,7}/);
            if (!m) return false;
            cleaned = m[0].replace(/\s+/g, '-');
        } else if (field === 'fssai_license') {
            const digits = normalizeDigits(cleaned).replace(/\D/g, '');
            if (!/^\d{14}$/.test(digits)) return false;
            cleaned = digits;
        } else if (field === 'pincode') {
            const digits = normalizeDigits(cleaned).replace(/\D/g, '');
            const m = digits.match(/\d{6}/);
            if (!m) return false;
            cleaned = m[0];
        } else if (field === 'bank_account') {
            const digits = normalizeDigits(cleaned).replace(/\D/g, '');
            if (digits.length < 9 || digits.length > 18) return false;
            cleaned = digits;
        } else if (field === 'phone') {
            const digits = normalizeDigits(cleaned).replace(/\D/g, '');
            const m = digits.match(/(?:91)?([6-9]\d{9})$/);
            if (!m) return false;
            cleaned = m[1];
        } else if (field === 'email') {
            const m = cleaned.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
            if (!m) return false;
            cleaned = m[0].toLowerCase();
        }

        if (!fields[field] || fields[field].confidence < score) {
            fields[field] = {
                value: cleaned,
                confidence: Math.min(0.99, Math.round(score * 1000) / 1000),
                ...(autoCorrected ? { autoCorrected: true, originalValue: originalValue || rawValue } : {}),
            };
        }
        return true;
    };

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const raw = (line.text || '').trim();
        if (!raw) continue;

        const match = findLabel(raw);
        if (!match) continue;
        const score = line.score ?? 0.75;

        // 1. Same line after colon/separator ("GSTIN: 29ABCDE1234F1Z5")
        const colonAt = raw.indexOf(':');
        if (colonAt !== -1) {
            const after = raw.slice(colonAt + 1).trim();
            if (after.length >= 2 && accept(match.field, after, Math.min(0.99, score + 0.04))) {
                continue;
            }
        }

        // 2. Spatial horizontal neighbor on the same visual row (table cell layout)
        if (line.bbox) {
            const rowMid = (line.bbox.y1 + line.bbox.y2) / 2;
            const rowHeight = Math.max(18, line.bbox.y2 - line.bbox.y1);
            const rightNeighbors = lines
                .filter((other, idx) =>
                    idx !== i &&
                    other.page === line.page &&
                    other.bbox &&
                    other.bbox.x1 > line.bbox!.x2 - 15 &&
                    Math.abs((other.bbox.y1 + other.bbox.y2) / 2 - rowMid) <= rowHeight * 0.9 &&
                    isValueLooking(other.text)
                )
                .sort((a, b) => a.bbox!.x1 - b.bbox!.x1);

            if (rightNeighbors.length > 0) {
                const neighborText = rightNeighbors.map(n => n.text.trim()).join(' ');
                const neighborScore = rightNeighbors[0].score ?? score;
                if (accept(match.field, neighborText, (score + neighborScore) / 2)) {
                    continue;
                }
            }
        }

        // 3. Next lines in reading order
        for (let j = i + 1; j < Math.min(i + 4, lines.length); j++) {
            const next = (lines[j].text || '').trim();
            if (!next || findLabel(next)) break;
            if (!isValueLooking(next)) continue;
            const nextScore = lines[j].score ?? score;
            if (accept(match.field, next, (score + nextScore) / 2)) break;
        }
    }

    // Merge flat regex extraction on fullText + OCR lines text
    const flat = [fullText || '', lines.map(l => l.text).join('\n')].filter(Boolean).join('\n');
    const regexFields = extractFieldsFromText(flat);
    for (const [k, v] of Object.entries(regexFields)) {
        if (!fields[k] && v && v.value && v.value !== 'Unknown Business') {
            fields[k] = v;
        }
    }

    // Sync legal_name <-> business_name so business_name is always populated when either is found
    if (!fields.business_name && fields.legal_name) {
        fields.business_name = { ...fields.legal_name };
    } else if (fields.business_name?.value === 'Unknown Business' && fields.legal_name) {
        fields.business_name = { ...fields.legal_name };
    }

    // Run synchronous field validation
    const attachValidation = (fieldKey: string, res: { isValid: boolean; errors?: any[]; message?: string }) => {
        if (!fields[fieldKey] || !res) return;
        fields[fieldKey].validationStatus = res.isValid ? 'valid' : 'invalid';
        if (!res.isValid) {
            fields[fieldKey].validationMessage = res.errors?.[0]?.message || res.message;
        }
    };
    if (fields.gstin?.value) {
        attachValidation('gstin', documentValidationService.validateGST(fields.gstin.value));
    }
    if (fields.pan?.value) {
        attachValidation('pan', documentValidationService.validatePAN(fields.pan.value));
    }
    if (fields.udyam_number?.value) {
        const ok = /^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/.test(fields.udyam_number.value);
        attachValidation('udyam_number', { isValid: ok, message: ok ? undefined : 'Expected UDYAM-XX-00-0000000 format' });
    }
    if (fields.ifsc_code?.value) {
        attachValidation('ifsc_code', documentValidationService.validateIFSCCode(fields.ifsc_code.value));
    }
    if (fields.business_name?.value) {
        const ok = fields.business_name.value.trim().length >= 3;
        attachValidation('business_name', { isValid: ok, message: ok ? undefined : 'Business name too short' });
    }
    if (fields.address?.value) {
        const ok = fields.address.value.trim().length >= 10;
        attachValidation('address', { isValid: ok, message: ok ? undefined : 'Address appears incomplete' });
    }

    return fields;
}

/** Flat-text extraction used for digital PDFs or when positional lines are unavailable. */
export function extractFieldsFromText(text: string): Record<string, any> {
    const fields: Record<string, any> = {};
    const content = text || '';

    const gstinMatch = content.match(/(?:GSTIN|GST\s*(?:No|Number))[:\s\-]*([0-9A-Z]{15})/i) ||
        content.match(/\b(\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d])\b/);
    if (gstinMatch) {
        const rep = repairGstin(gstinMatch[1] || gstinMatch[0]);
        if (rep) fields.gstin = { value: rep.value, confidence: 0.95, autoCorrected: rep.autoCorrected };
    }

    const panMatch = content.match(/(?:PAN|Permanent\s+Account\s+Number)[:\s\-]*([A-Z0-9]{10})/i) ||
        content.match(/\b([A-Z]{5}\d{4}[A-Z])\b/);
    if (panMatch) {
        const rep = repairPan(panMatch[1] || panMatch[0]);
        if (rep) fields.pan = { value: rep.value, confidence: 0.94, autoCorrected: rep.autoCorrected };
    }
    if (!fields.pan && fields.gstin?.value?.length === 15) {
        const derived = fields.gstin.value.slice(2, 12);
        if (/^[A-Z]{5}\d{4}[A-Z]$/.test(derived)) {
            fields.pan = { value: derived, confidence: 0.9, derivedFrom: 'gstin' };
        }
    }

    const udyamMatch = content.match(/\bUDYAM[-\s]?[A-Z]{2}[-\s]?\d{2}[-\s]?\d{6,7}\b/i);
    if (udyamMatch) {
        fields.udyam_number = { value: udyamMatch[0].toUpperCase().replace(/\s+/g, '-'), confidence: 0.94 };
    }

    const fssaiMatch = content.match(/(?:FSSAI|License\s*(?:No|Number))[:\s\-]*(\d{14})/i) ||
        content.match(/\b(\d{14})\b/);
    if (fssaiMatch) {
        fields.fssai_license = { value: fssaiMatch[1], confidence: 0.9 };
    }

    const ifscMatch = content.match(/(?:IFSC(?:\s*Code)?)[:\s\-]*([A-Z0-9]{11})/i) ||
        content.match(/\b([A-Z]{4}[0O][A-Z0-9]{6})\b/);
    if (ifscMatch) {
        const rep = repairIfsc(ifscMatch[1] || ifscMatch[0]);
        if (rep) fields.ifsc_code = { value: rep.value, confidence: 0.92, autoCorrected: rep.autoCorrected };
    }

    const accountMatch = content.match(/(?:Bank\s*Account(?:\s*(?:No|Number))?|Account\s*(?:No|Number)|A\/c\s*No\.?)[:\s\-]*(\d{9,18})/i);
    if (accountMatch) {
        fields.bank_account = { value: accountMatch[1], confidence: 0.9 };
    }

    const bankMatch = content.match(/(?:Bank\s*Name|Name\s*of\s*Bank)[:\s\-]*([A-Za-z0-9 &.,-]{3,60})/i);
    if (bankMatch) {
        fields.bank_name = { value: cleanName(bankMatch[1]), confidence: 0.85 };
    }

    const pinMatch = content.match(/(?:PIN\s*Code|Pincode|PIN)[:\s\-]*(\d{6})\b/i) || content.match(/\b([1-8]\d{5})\b/);
    if (pinMatch) {
        fields.pincode = { value: pinMatch[1], confidence: 0.88 };
    }

    const emailMatch = content.match(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/);
    if (emailMatch) {
        fields.email = { value: emailMatch[0].toLowerCase(), confidence: 0.92 };
    }

    const phoneMatch = content.match(/(?:Mobile|Phone|Contact|Tel)[:\s\-]*(?:\+91[\s-]?)?([6-9]\d{9})\b/i) ||
        content.match(/\b([6-9]\d{9})\b/);
    if (phoneMatch) {
        fields.phone = { value: phoneMatch[1], confidence: 0.88 };
    }

    const addressMatch = content.match(/(?:Principal\s*Place\s*of\s*Business|Registered\s*Address|Plant\/Office\s*Address|Address)[:\s\-]+([^\n]{10,220})/i);
    if (addressMatch) {
        fields.address = { value: cleanName(addressMatch[1]), confidence: 0.85 };
    }

    const stateMatch = content.match(/(?:State(?:\s*\/\s*UT)?)[:\s\-]+([A-Za-z ]{3,40})/i);
    if (stateMatch) {
        fields.state = { value: cleanName(stateMatch[1]), confidence: 0.85 };
    }

    const dateMatch = content.match(/(?:Date\s*of\s*(?:Incorporation|Registration|Commencement|Issue))[:\s\-]*(\d{2}[-/]\d{2}[-/]\d{4}|\d{4}-\d{2}-\d{2})/i);
    if (dateMatch) {
        fields.incorporation_date = { value: dateMatch[1], confidence: 0.88 };
    }

    const entMatch = content.match(/(?:Type\s*of\s*Enterprise|Enterprise\s*Type)[:\s\-]*(Micro|Small|Medium|Large|Proprietorship|Partnership|Private\s*Limited)/i);
    if (entMatch) {
        fields.enterprise_type = { value: entMatch[1], confidence: 0.88 };
    }

    const ownerMatch = content.match(/(?:Name\s*of\s*Proprietor|Proprietor|Owner\s*Name|Authorized\s*Signatory)[:\s\-]+([A-Za-z .]{3,60})/i);
    if (ownerMatch) {
        fields.owner_name = { value: cleanName(ownerMatch[1]), confidence: 0.84 };
    }

    const businessName = extractBusinessName(content);
    if (businessName !== 'Unknown Business') {
        fields.business_name = { value: businessName, confidence: 0.88 };
    }

    return fields;
}

export async function processDocumentWithRealAI(
    fileBuffer: Buffer,
    mimeType: string,
    docType: string = 'UNKNOWN',
    _userId: string = 'anonymous'
): Promise<any> {
    const documentId = uuidv4();

    try {
        let text = '';
        let fields: Record<string, any> = {};
        let ocrMethod = '';
        let ocrLines: OcrLine[] | null = null;

        // 1. Primary engine: PaddleOCR (PP-OCRv5 + pypdfium2 hybrid for PDFs & images)
        if (process.env.DISABLE_PADDLE_OCR !== 'true') {
            const paddle = await runPaddleOcr(fileBuffer, mimeType);
            if (paddle) {
                text = paddle.text;
                ocrLines = paddle.lines;
                ocrMethod = paddle.engine === 'pypdfium2-text'
                    ? `pypdfium2 PDF Text Layer (${paddle.lines.length} lines, ${paddle.elapsed}s)`
                    : `PaddleOCR PP-OCRv5 (${paddle.lines.length} lines, ${(paddle.meanScore * 100).toFixed(1)}%, ${paddle.elapsed}s)`;
                console.log(`[LocalAI] ${ocrMethod}`);
            } else {
                console.log(`[LocalAI] PaddleOCR returned empty or unavailable. Running fallback pipeline...`);
            }
        }

        // 2. Fallback for PDFs: pdf-parse -> pypdfium2 text recovery
        if (!text && mimeType === 'application/pdf') {
            try {
                const pdfData = await pdfParse(fileBuffer);
                if (pdfData.text && pdfData.text.trim().length >= 15) {
                    text = pdfData.text;
                    ocrMethod = 'pdf-parse Local';
                }
            } catch (parseError: any) {
                console.log(`[LocalAI] pdf-parse skipped: ${parseError.message}`);
            }

            if (!text || text.trim().length < 15) {
                const recovered = await runPdfRecover(fileBuffer, 60000);
                if (recovered && recovered.trim().length >= 15) {
                    text = recovered;
                    ocrMethod = 'pypdfium2 recovery';
                }
            }
        }

        // 3. Cloud Vision / PDF OCR fallback (essential on Render Node cloud where Python/PaddleOCR is unavailable)
        if ((!text || text.trim().length < 15) && process.env.GEMINI_API_KEY) {
            try {
                const payloadBuffer = mimeType === 'application/pdf'
                    ? fileBuffer
                    : await sharp(fileBuffer).rotate().png().toBuffer();
                const payloadMime = mimeType === 'application/pdf' ? 'application/pdf' : 'image/png';
                for (const model of ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.1-flash-lite']) {
                    const ctrl = new AbortController();
                    const timer = setTimeout(() => ctrl.abort(), 20000);
                    let geminiRes: Response;
                    try {
                        geminiRes = await fetch(
                            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`,
                            {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                    contents: [{
                                        parts: [
                                            { text: 'Transcribe every line of readable text from this Indian business document (GST, PAN, Udyam, FSSAI, Shop License, Bank Proof) verbatim, preserving labels and values.' },
                                            { inline_data: { mime_type: payloadMime, data: payloadBuffer.toString('base64') } },
                                        ],
                                    }],
                                    generationConfig: { temperature: 0 },
                                }),
                                signal: ctrl.signal as any,
                            }
                        );
                    } finally {
                        clearTimeout(timer);
                    }
                    if (geminiRes.ok) {
                        const gData: any = await geminiRes.json();
                        const candidateText = gData?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join('\n').trim();
                        if (candidateText && candidateText.length >= 10) {
                            text = candidateText;
                            ocrMethod = `Gemini Vision OCR (${model})`;
                            break;
                        }
                    } else if (geminiRes.status === 429) {
                        await new Promise(r => setTimeout(r, 1200));
                    }
                }
            } catch (geminiErr: any) {
                console.warn('[LocalAI] Gemini OCR fallback skipped:', geminiErr.message);
            }
        }

        if ((!text || text.trim().length < 15) && mimeType !== 'application/pdf' && process.env.OPENAI_API_KEY) {
            try {
                const pngBuf = await sharp(fileBuffer).rotate().png().toBuffer();
                const resp = await fetch('https://api.openai.com/v1/chat/completions', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
                    },
                    body: JSON.stringify({
                        model: 'gpt-4o-mini',
                        messages: [
                            {
                                role: 'user',
                                content: [
                                    { type: 'text', text: 'Transcribe all visible text on this Indian business document verbatim, line by line.' },
                                    { type: 'image_url', image_url: { url: `data:image/png;base64,${pngBuf.toString('base64')}` } },
                                ],
                            },
                        ],
                        max_tokens: 1500,
                    }),
                });
                if (resp.ok) {
                    const data: any = await resp.json();
                    const oaiText = data?.choices?.[0]?.message?.content || '';
                    if (oaiText.trim().length >= 10) {
                        text = oaiText;
                        ocrMethod = 'OpenAI Vision Fallback';
                    }
                }
            } catch (visionErr: any) {
                console.warn('[LocalAI] OpenAI Vision OCR fallback skipped:', visionErr.message);
            }
        }

        fields = ocrLines && ocrLines.length > 0
            ? extractFieldsFromLines(ocrLines, text)
            : extractFieldsFromText(text);

        const overallConfidence = ocrLines && ocrLines.length
            ? Math.min(0.99, ocrLines.reduce((s, l) => s + l.score, 0) / ocrLines.length)
            : (text.trim().length > 20 ? 0.85 : 0.4);

        return {
            success: true,
            documentId,
            rawText: text,
            fields,
            confidence: Math.round(overallConfidence * 1000) / 1000,
            ocrMethod: ocrMethod || 'Hybrid OCR',
            documentType: docType,
            ocrLines: ocrLines ?? [],
        };
    } catch (error: any) {
        console.error('[LocalAI] Document extraction failed:', error);
        return {
            success: false,
            documentId,
            rawText: '',
            fields: {},
            confidence: 0,
            ocrMethod: 'failed',
            documentType: docType,
            error: error.message,
        };
    }
}

/**
 * Product Analysis fallback using TensorFlow.js MobileNet
 */
export async function analyzeProductWithRealAI(
    imageBuffer: Buffer,
    textDescription: string = '',
    _mimeType: string = 'image/jpeg'
): Promise<any> {
    try {
        const { data, info } = await sharp(imageBuffer)
            .removeAlpha()
            .resize(224, 224, { fit: 'cover' })
            .raw()
            .toBuffer({ resolveWithObject: true });

        const numChannels = 3;
        const numPixels = info.width * info.height;
        const values = new Int32Array(numPixels * numChannels);

        for (let i = 0; i < numPixels; i++) {
            for (let c = 0; c < numChannels; ++c) {
                values[i * numChannels + c] = data[i * numChannels + c];
            }
        }

        const tensor3d = tf.tensor3d(values, [info.height, info.width, numChannels], 'int32');
        const model = await mobilenet.load();
        const predictions = await model.classify(tensor3d);
        tensor3d.dispose();

        const detectedObject = predictions.length > 0 ? predictions[0].className : (textDescription || 'Product');
        const descLower = (textDescription + ' ' + detectedObject).toLowerCase();

        let category = 'General';
        if (descLower.includes('charger') || descLower.includes('electronic') || descLower.includes('phone') || descLower.includes('laptop')) category = 'Electronics & Appliances';
        else if (descLower.includes('bottle') || descLower.includes('grocery') || descLower.includes('food')) category = 'Food & Beverages';
        else if (descLower.includes('shirt') || descLower.includes('shoe') || descLower.includes('cloth')) category = 'Fashion & Lifestyle';

        return {
            success: true,
            productName: detectedObject.split(',')[0].substring(0, 50),
            category,
            subcategory: 'General Items',
            taxonomyCode: generateTaxonomyCode(category),
            confidence: predictions.length > 0 ? predictions[0].probability : 0.75,
            dominantColors: [],
            detectedObjects: predictions.map(p => ({ class: p.className, confidence: p.probability })),
            attributes: { Type: category, 'AI Detection': detectedObject },
        };
    } catch (error: any) {
        return {
            success: true,
            productName: textDescription || 'Unknown Product',
            category: 'General',
            subcategory: 'Uncategorized',
            taxonomyCode: 'nic2004:52110',
            confidence: 0.5,
            dominantColors: [],
            detectedObjects: [],
            attributes: { Type: 'General' },
            error: error.message,
        };
    }
}

function generateTaxonomyCode(category: string): string {
    const cat = (category || '').toLowerCase();
    if (cat.includes('grocery') || cat.includes('food')) return 'nic2004:55201';
    if (cat.includes('fashion') || cat.includes('cloth')) return 'nic2004:14101';
    if (cat.includes('electronic')) return 'nic2004:26401';
    if (cat.includes('health') || cat.includes('pharma')) return 'nic2004:20221';
    if (cat.includes('home') || cat.includes('decor')) return 'nic2004:46411';
    return 'nic2004:52110';
}
