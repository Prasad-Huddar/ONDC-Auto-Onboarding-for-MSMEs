import { describe, it, expect } from 'vitest';
import { extractFieldsFromLines, extractFieldsFromText } from '../realAIService.js';
import { matchONDCTaxonomy, isValidTaxonomyCode, getFlattenedTaxonomyOptions } from '../../../shared/ondcTaxonomy.js';
import { bppAutoGenerationService } from '../bppAutoGenerationService.js';

describe('Document OCR Field Extraction', () => {
  it('extracts GSTIN, PAN, Udyam, IFSC, Bank Account, Contact and Legal Name from OCR lines', () => {
    const lines = [
      { text: 'Registration Certificate', score: 0.99, bbox: { x1: 10, y1: 10, x2: 200, y2: 30 }, page: 1 },
      { text: 'GSTIN/UIN :', score: 0.98, bbox: { x1: 10, y1: 50, x2: 120, y2: 70 }, page: 1 },
      { text: '29AABCU9603R1ZM', score: 0.99, bbox: { x1: 130, y1: 50, x2: 320, y2: 70 }, page: 1 },
      { text: 'Legal Name', score: 0.97, bbox: { x1: 10, y1: 85, x2: 120, y2: 105 }, page: 1 },
      { text: 'KLE TECH TRADERS PRIVATE LIMITED', score: 0.98, bbox: { x1: 130, y1: 85, x2: 420, y2: 105 }, page: 1 },
      { text: 'Udyam Registration Number: UDYAM-KR-02-0012345', score: 0.96, bbox: { x1: 10, y1: 120, x2: 420, y2: 140 }, page: 1 },
      { text: 'PAN: AABCU9603R', score: 0.97, bbox: { x1: 10, y1: 155, x2: 220, y2: 175 }, page: 1 },
      { text: 'IFSC: SBIN0001234', score: 0.95, bbox: { x1: 10, y1: 190, x2: 220, y2: 210 }, page: 1 },
      { text: 'Account Number: 123456789012', score: 0.95, bbox: { x1: 10, y1: 225, x2: 280, y2: 245 }, page: 1 },
      { text: 'Email: orders@kletechtraders.in Phone: 9876543210', score: 0.96, bbox: { x1: 10, y1: 260, x2: 420, y2: 280 }, page: 1 },
    ];

    const fields = extractFieldsFromLines(lines);

    expect(fields.gstin?.value).toBe('29AABCU9603R1ZM');
    expect(fields.gstin?.validationStatus).toBe('valid');
    expect(fields.pan?.value).toBe('AABCU9603R');
    expect(fields.pan?.validationStatus).toBe('valid');
    expect(fields.udyam_number?.value).toBe('UDYAM-KR-02-0012345');
    expect(fields.udyam_number?.validationStatus).toBe('valid');
    expect(fields.ifsc_code?.value).toBe('SBIN0001234');
    expect(fields.ifsc_code?.validationStatus).toBe('valid');
    expect(fields.bank_account?.value).toBe('123456789012');
    expect(fields.legal_name?.value).toContain('KLE TECH TRADERS');
    expect(fields.email?.value).toBe('orders@kletechtraders.in');
    expect(fields.phone?.value).toBe('9876543210');
  });

  it('extracts fields reliably from flat PDF text', () => {
    const flatText = `
      Goods and Services Tax Identification Number: 27AADCB2230M1Z2
      Trade Name: Bharat Kirana Mart LLP
      Address: 42 MG Road, Hubballi, Karnataka - 580021
    `;
    const fields = extractFieldsFromText(flatText);

    expect(fields.gstin?.value).toBe('27AADCB2230M1Z2');
    expect(fields.pan?.value).toBe('AADCB2230M');
    expect(fields.pincode?.value).toBe('580021');
  });
});

describe('ONDC Taxonomy Matching Engine', () => {
  it('maps clothing, electronics, drinkware, and sports items to accurate NIC-2004 codes and ONDC domains', () => {
    const shirt = matchONDCTaxonomy({
      name: 'Navy Blue Cotton Polo T-Shirt',
      description: 'Men casual breathable 100% cotton apparel',
      category: 'Fashion & Lifestyle',
      detectedObjects: ['shirt', 'person'],
    });
    expect(shirt.ondcDomain).toBe('ONDC:RET12');
    expect(shirt.taxonomyCode).toMatch(/^nic2004:/);
    expect(isValidTaxonomyCode(shirt.taxonomyCode)).toBe(true);
    expect(shirt.confidence).toBeGreaterThan(0.5);

    const laptop = matchONDCTaxonomy({
      name: 'Wireless Bluetooth Headphones',
      description: 'Noise cancelling over-ear electronics audio device',
    });
    expect(laptop.ondcDomain).toBe('ONDC:RET14');
    expect(isValidTaxonomyCode(laptop.taxonomyCode)).toBe(true);

    const bottle = matchONDCTaxonomy({
      name: 'Stainless Steel Insulated Water Bottle 1L',
      detectedObjects: ['bottle'],
    });
    expect(bottle.ondcDomain).toBe('ONDC:RET16');
    expect(isValidTaxonomyCode(bottle.taxonomyCode)).toBe(true);
  });

  it('provides flattened taxonomy dropdown options with domains and HSN codes', () => {
    const options = getFlattenedTaxonomyOptions();
    expect(options.length).toBeGreaterThan(15);
    for (const opt of options) {
      expect(opt.value.startsWith('nic2004:')).toBe(true);
      expect(opt.domain.startsWith('ONDC:')).toBe(true);
      expect(opt.hsn).toMatch(/^\d{4,8}$/);
    }
  });
});

describe('One-Click ONDC BPP Seller App Generation & Validation', () => {
  it('generates valid ONDC v1.2.0 config, catalog, payload templates, and OpenAPI 3.0 spec with real cryptographic keys', async () => {
    const profile = {
      user_id: 'test-seller-1',
      business_name: 'KLE MSME Artisans',
      legal_name: 'KLE MSME Artisans Pvt Ltd',
      gstin: '29AABCU9603R1ZM',
      pan: 'AABCU9603R',
      registered_address: '10 Vidyanagar, Hubballi',
      city: 'Hubballi',
      state: 'Karnataka',
      pincode: '580021',
      email: 'seller@kleartisans.in',
      phone: '9876543210',
      bank_account_number: '123456789012',
      bank_ifsc: 'SBIN0001234',
      bank_name: 'State Bank of India',
    };

    const products = [
      {
        id: '550e8400-e29b-41d4-a716-446655440001',
        name: 'Crimson Cotton Kurta',
        description: 'Handcrafted crimson cotton kurta for festive and daily wear.',
        price: 899,
        mrp: 1199,
        category: 'Fashion & Lifestyle',
        taxonomy_code: 'nic2004:14101',
        hsn_code: '62052000',
        images: ['/uploads/products/kurta.jpg'],
        attributes: { color: 'Crimson Red', colorHex: '#DC143C', ondcDomain: 'ONDC:RET12' },
        stock_quantity: 20,
      },
    ];

    const config = await bppAutoGenerationService.generateBPPConfig(profile, {
      baseOrigin: 'http://localhost:8080',
      domain: 'ONDC:RET12',
    });

    expect(config.keys.signing_public_key.length).toBeGreaterThan(20);
    expect(config.keys.encryption_public_key.length).toBeGreaterThan(20);
    expect(config.bpp_uri).toBe('http://localhost:8080/api/bpp');
    expect(config.provider.gstin).toBe('29AABCU9603R1ZM');

    const catalog = await bppAutoGenerationService.generateBPPCatalog(products, profile, config);
    const items = catalog.message.catalog['bpp/providers'][0].items;
    expect(items).toHaveLength(1);
    expect(items[0].price.value).toBe('899.00');
    expect(items[0].category_id).toBe('nic2004:14101');

    const templates = bppAutoGenerationService.generatePayloadTemplates(config, catalog);
    expect(templates.select.message.order.items[0].id).toBe('550e8400-e29b-41d4-a716-446655440001');
    expect(templates.confirm.message.order.payment.params.amount).toBe('899.00');

    const openApi = bppAutoGenerationService.generateOpenAPISpec(config);
    expect(openApi.openapi).toBe('3.0.3');
    expect(openApi.paths['/search']).toBeDefined();
    expect(openApi.paths['/confirm']).toBeDefined();

    const cfgVal = await bppAutoGenerationService.validateBPPConfig(config);
    const catVal = await bppAutoGenerationService.validateBPPCatalog(catalog);

    expect(cfgVal.isValid).toBe(true);
    expect(cfgVal.complianceScore).toBe(100);
    expect(catVal.isValid).toBe(true);
    expect(catVal.complianceScore).toBe(100);
  });
});
