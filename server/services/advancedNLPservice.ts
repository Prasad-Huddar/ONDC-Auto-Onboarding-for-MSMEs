import OpenAI from 'openai';

interface BusinessInfo {
  businessName: string;
  gstNumber?: string;
  panNumber?: string;
  address: string;
  phone?: string;
  email?: string;
  businessType: string;
  industry: string;
  description: string;
  confidence: number;
}

interface DocumentAnalysis {
  businessInfo?: BusinessInfo;
  documentType: 'GST' | 'PAN' | 'FSSAI' | 'SHOP_LICENSE' | 'OTHER';
  extractedFields: Record<string, any>;
  summary: string;
  confidence: number;
}

class AdvancedNLPService {
  private openai: OpenAI | null = null;

  constructor() {
    const apiKey = process.env.OPENAI_API_KEY;
    if (apiKey) {
      this.openai = new OpenAI({
        apiKey: apiKey,
      });
    }
  }

  private validateBusinessDocument(text: string): { isValid: boolean; message: string } {
    const lowerText = text.toLowerCase();

    // Business document keywords for Indian businesses - more specific
    const businessKeywords = [
      // Business identifiers - specific to business context
      'gst', 'gstin', 'pan', 'pan number', 'tan', 'cin', 'llpin', 'udyam', 'msme', 'fssai', 'shop license',
      'trade license', 'business license', 'registration certificate', 'incorporation certificate',

      // Business entity types - specific business contexts
      'private limited company', 'limited company', 'pvt ltd', 'ltd', 'llp', 'partnership firm',
      'sole proprietorship', 'proprietorship', 'micro enterprise', 'small enterprise', 'medium enterprise',

      // Business roles - business specific
      'proprietor', 'partner', 'director', 'managing director', 'ceo', 'managing partner',
      'authorized signatory', 'signatory', 'chairman', 'secretary',

      // Government/business authority terms
      'ministry of corporate affairs', 'rocs', 'registrar of companies', 'income tax department',
      'central board of direct taxes', 'fssai', 'food safety authority', 'shop establishment act',

      // Business operations
      'manufacturing', 'trading', 'retail', 'wholesale', 'service provider', 'consultant',
      'factory license', 'establishment license', 'business permit',

      // Financial/business banking
      'current account', 'business account', 'corporate account', 'ifsc code', 'micr code',
      'bank guarantee', 'letter of credit', 'business loan'
    ];

    // Check for business keywords - require multiple matches for stronger validation
    const businessKeywordMatches = businessKeywords.filter(keyword =>
      lowerText.includes(keyword.toLowerCase())
    );
    const hasStrongBusinessKeywords = businessKeywordMatches.length >= 2;

    // Check for business identifiers (GST, PAN, etc.) - these are definitive
    const businessIdentifiers = [
      /\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}\b/i, // GST
      /\b[A-Z]{5}\d{4}[A-Z]{1}\b/, // PAN
      /\b\d{14}\b/, // FSSAI
      /\bUDYAM[\/\-\s]*\w{2}[\/\-\s]*\d{2}[\/\-\s]*\d{7}\b/i, // UDYAM
      /\bU\d{14}\b/, // CIN
      /\b\d{21}\b/ // Aadhaar (though not business, sometimes used)
    ];

    const hasBusinessIdentifiers = businessIdentifiers.some(pattern =>
      pattern.test(text)
    );

    // Reject documents that are clearly not business-related - expanded list
    const nonBusinessKeywords = [
      // Education
      'exam', 'question paper', 'test', 'quiz', 'assignment', 'homework', 'course', 'curriculum',
      'syllabus', 'semester', 'grade', 'marks', 'result', 'admission', 'enrollment', 'registration form',
      'application form', 'scholarship', 'tuition', 'fee receipt', 'transcript', 'diploma', 'degree certificate',

      // Property/Real Estate
      'property', 'real estate', 'land', 'house', 'apartment', 'flat', 'plot', 'survey number',
      'patta', 'deed', 'title deed', 'ownership', 'transfer', 'registry', 'sub-registry',

      // Personal Documents
      'marriage certificate', 'birth certificate', 'death certificate', 'divorce', 'caste certificate',
      'income certificate', 'residence certificate', 'domicile certificate', 'passport', 'visa',
      'driving license', 'aadhaar card', 'voter id', 'ration card',

      // Medical/Health
      'medical', 'hospital', 'prescription', 'diagnosis', 'treatment', 'doctor', 'patient',
      'medicine', 'pharmacy', 'clinic', 'health', 'insurance claim',

      // Travel/Transportation
      'ticket', 'booking', 'reservation', 'pnr', 'flight', 'train', 'bus', 'hotel', 'travel',
      'tourism', 'immigration', 'embassy', 'consulate',

      // Personal Finance (non-business)
      'salary slip', 'pay slip', 'payslip', 'salary certificate', 'bank statement', 'personal loan',
      'credit card statement', 'mutual fund', 'investment', 'demat account',

      // General non-business
      'receipt', 'bill', 'invoice', 'payment voucher', 'cash memo', 'acknowledgement'
    ];

    const nonBusinessKeywordMatches = nonBusinessKeywords.filter(keyword =>
      lowerText.includes(keyword.toLowerCase())
    );
    const hasNonBusinessKeywords = nonBusinessKeywordMatches.length > 0;

    // Education-specific rejection - very strict
    const educationKeywords = [
      'course registration', 'course certificate', 'educational', 'academic', 'university registration',
      'college registration', 'student registration', 'admission form', 'enrollment form'
    ];
    const hasEducationKeywords = educationKeywords.some(keyword =>
      lowerText.includes(keyword.toLowerCase())
    );

    // If it's clearly educational, reject immediately
    if (hasEducationKeywords) {
      return {
        isValid: false,
        message: 'Educational documents are not accepted. Please upload business registration certificates, licenses, or other official business documents required for ONDC onboarding.'
      };
    }

    // If it has non-business keywords and no strong business indicators, reject
    if (hasNonBusinessKeywords && !hasBusinessIdentifiers && !hasStrongBusinessKeywords) {
      return {
        isValid: false,
        message: 'This document does not appear to be a valid business document. Please upload business registration certificates, licenses, or other official business documents required for ONDC onboarding.'
      };
    }

    // If it has definitive business identifiers, accept
    if (hasBusinessIdentifiers) {
      return {
        isValid: true,
        message: 'Valid business document detected'
      };
    }

    // If it has multiple business keywords, accept
    if (hasStrongBusinessKeywords) {
      return {
        isValid: true,
        message: 'Valid business document detected'
      };
    }

    // If unclear, check text length and structure
    if (text.length < 200) {
      return {
        isValid: false,
        message: 'Document appears too short to contain valid business information. Please upload complete business documents.'
      };
    }

    // Check for generic business patterns
    const genericBusinessPatterns = [
      /registered.*office/i,
      /principal.*place.*business/i,
      /business.*address/i,
      /authorized.*capital/i,
      /paid.*capital/i,
      /director.*details/i,
      /company.*secretary/i
    ];

    const hasGenericBusinessPatterns = genericBusinessPatterns.some(pattern =>
      pattern.test(text)
    );

    if (hasGenericBusinessPatterns) {
      return {
        isValid: true,
        message: 'Valid business document detected'
      };
    }

    // Default: reject if not clearly business-related
    return {
      isValid: false,
      message: 'Unable to identify this as a valid business document. Please upload official business registration certificates, GST certificates, PAN cards, FSSAI licenses, or other business-related documents required for ONDC onboarding.'
    };
  }

  async analyzeBusinessDocument(text: string, documentType: string): Promise<DocumentAnalysis> {
    try {
      // First, validate that this is actually a business document
      const validation = this.validateBusinessDocument(text);
      if (!validation.isValid) {
        return {
          businessInfo: undefined,
          documentType: 'OTHER',
          extractedFields: {},
          summary: validation.message,
          confidence: 0.0
        };
      }

      if (!this.openai) {
        // Fallback to basic extraction if no OpenAI
        return this.basicDocumentAnalysis(text, documentType);
      }

      const prompt = this.buildDocumentAnalysisPrompt(text, documentType);

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4',
        messages: [
          {
            role: 'system',
            content: 'You are an expert document analyzer for Indian business documents. Extract structured information accurately.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.1,
        max_tokens: 1000
      });

      const analysis = JSON.parse(response.choices[0].message.content || '{}');

      return {
        businessInfo: analysis.businessInfo,
        documentType: analysis.documentType || documentType as any,
        extractedFields: analysis.extractedFields || {},
        summary: analysis.summary || 'Document analyzed successfully',
        confidence: analysis.confidence || 0.8
      };
    } catch (error) {
      console.error('Advanced NLP analysis failed:', error);
      return this.basicDocumentAnalysis(text, documentType);
    }
  }

  private buildDocumentAnalysisPrompt(text: string, documentType: string): string {
    return `
Analyze this ${documentType} document text and extract business information in JSON format:

DOCUMENT TEXT:
${text}

Please return a JSON object with this structure:
{
  "businessInfo": {
    "businessName": "extracted business name",
    "gstNumber": "GST number if found",
    "panNumber": "PAN number if found",
    "address": "complete business address",
    "phone": "phone number if found",
    "email": "email if found",
    "businessType": "type of business (retail, manufacturing, service, etc.)",
    "industry": "industry sector",
    "description": "brief description of business",
    "confidence": 0.95
  },
  "documentType": "${documentType}",
  "extractedFields": {
    "all relevant fields based on document type": "values"
  },
  "summary": "brief summary of what was extracted",
  "confidence": 0.95
}

For GST certificates, extract: GSTIN, Legal Name, Trade Name, Address, Registration Date, Constitution
For PAN cards, extract: PAN Number, Name, Father's Name, Date of Birth
For FSSAI licenses, extract: FSSAI Number, Licensee Name, Address, Validity
For Shop Licenses, extract: License Number, Shop Name, Address, Validity

Be precise and only include information that is clearly present in the text.
`;
  }

  private basicDocumentAnalysis(text: string, documentType: string): DocumentAnalysis {
    // First validate the document
    const validation = this.validateBusinessDocument(text);
    if (!validation.isValid) {
      return {
        businessInfo: undefined,
        documentType: 'OTHER',
        extractedFields: {},
        summary: validation.message,
        confidence: 0.0
      };
    }

    // Basic regex-based extraction as fallback
    const extractedFields: Record<string, any> = {};
    let businessInfo: BusinessInfo | undefined;

    // =====================================================
    // UNIVERSAL FIELD EXTRACTION - runs for ALL document types
    // This ensures GSTIN, PAN, etc. are extracted from any PDF
    // =====================================================

    // GSTIN extraction - comprehensive patterns for any document
    const universalGstPatterns = [
      // Standard GSTIN format: 22AAAAA0000A1Z5
      /\b(\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d][Z][A-Z\d])\b/gi,
      // With label
      /(?:GSTIN|GST|GST\s*No\.?|GST\s*Number|GST\s*IN)[:\s]*([0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z][Z][0-9A-Z])/gi,
      // Alternative formats
      /\b(\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1})\b/gi,
      /\b(\d{2}[A-Z]{5}\d{4}[A-Z]{3})\b/gi,
      // Relaxed pattern for OCR errors
      /\b(\d{2}[A-Z0-9]{5}\d{4}[A-Z0-9]{4})\b/gi
    ];

    for (const pattern of universalGstPatterns) {
      const matches = text.match(pattern);
      if (matches && matches.length > 0) {
        // Clean the match
        let gst = matches[0].replace(/^(?:GSTIN|GST|GST\s*No\.?|GST\s*Number|GST\s*IN)[:\s]*/i, '').trim();
        // Validate it looks like a GSTIN (15 chars, starts with state code)
        if (gst.length >= 15 && /^\d{2}/.test(gst)) {
          extractedFields.gstin = gst.substring(0, 15).toUpperCase();
          extractedFields.gstNumber = extractedFields.gstin;
          console.log('Universal extraction found GSTIN:', extractedFields.gstin);
          break;
        }
      }
    }

    // PAN extraction - comprehensive patterns
    const universalPanPatterns = [
      /\b([A-Z]{5}\d{4}[A-Z])\b/g,
      /(?:PAN|PAN\s*No\.?|PAN\s*Number|Permanent\s*Account\s*Number)[:\s]*([A-Z]{5}\d{4}[A-Z])/gi
    ];

    for (const pattern of universalPanPatterns) {
      const matches = text.match(pattern);
      if (matches && matches.length > 0) {
        let pan = matches[0].replace(/^(?:PAN|PAN\s*No\.?|PAN\s*Number|Permanent\s*Account\s*Number)[:\s]*/i, '').trim();
        if (pan.length === 10 && /^[A-Z]{5}\d{4}[A-Z]$/.test(pan)) {
          extractedFields.panNumber = pan.toUpperCase();
          extractedFields.pan = extractedFields.panNumber;
          console.log('Universal extraction found PAN:', extractedFields.panNumber);
          break;
        }
      }
    }

    // UDYAM Registration extraction
    const universalUdyamPatterns = [
      /\bUDYAM[-\s]?([A-Z]{2})[-\s]?(\d{2})[-\s]?(\d{7})\b/gi,
      /(?:UDYAM\s*(?:Registration)?\s*(?:No\.?|Number)?)[:\s]*([A-Z]{2}[-\s]?\d{2}[-\s]?\d{7})/gi
    ];

    for (const pattern of universalUdyamPatterns) {
      const match = text.match(pattern);
      if (match) {
        extractedFields.udyamNumber = match[0].replace(/^UDYAM[-\s]?/i, 'UDYAM-').toUpperCase();
        console.log('Universal extraction found UDYAM:', extractedFields.udyamNumber);
        break;
      }
    }

    // FSSAI License extraction
    const fssaiMatch = text.match(/\b(\d{14})\b/);
    if (fssaiMatch) {
      extractedFields.fssaiNumber = fssaiMatch[1];
      console.log('Universal extraction found FSSAI:', extractedFields.fssaiNumber);
    }

    // Email extraction
    const emailMatch = text.match(/\b([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,})\b/);
    if (emailMatch) {
      extractedFields.email = emailMatch[1].toLowerCase();
      console.log('Universal extraction found Email:', extractedFields.email);
    }

    // Phone extraction
    const phonePatterns = [
      /(?:Phone|Mobile|Contact|Tel)[:\s]*([+]?\d[\d\s-]{9,14})/gi,
      /\b([+]?91[\s-]?\d{10})\b/g,
      /\b(\d{10})\b/g
    ];

    for (const pattern of phonePatterns) {
      const match = text.match(pattern);
      if (match) {
        const phone = match[0].replace(/^(?:Phone|Mobile|Contact|Tel)[:\s]*/i, '').replace(/[\s-]/g, '');
        if (phone.replace(/\D/g, '').length >= 10) {
          extractedFields.phone = phone;
          console.log('Universal extraction found Phone:', extractedFields.phone);
          break;
        }
      }
    }

    // Pincode extraction
    const pincodePatterns = [
      /(?:PIN|Pincode|PIN\s*Code|Postal\s*Code)[:\s]*(\d{6})\b/gi,
      /\b(\d{6})\b(?=\s*(?:,|\.|$|\n|India|Maharashtra|Karnataka|Tamil|Gujarat|Delhi|Rajasthan))/gi
    ];

    for (const pattern of pincodePatterns) {
      const match = text.match(pattern);
      if (match) {
        const pincode = match[0].replace(/^(?:PIN|Pincode|PIN\s*Code|Postal\s*Code)[:\s]*/i, '').trim();
        if (/^\d{6}$/.test(pincode)) {
          extractedFields.pincode = pincode;
          console.log('Universal extraction found Pincode:', extractedFields.pincode);
          break;
        }
      }
    }

    // Business Name extraction - generic patterns
    const businessNamePatterns = [
      /(?:Legal\s*Name|Trade\s*Name|Business\s*Name|Name\s*of\s*(?:Business|Entity|Enterprise|Company|Firm))[:\s]*([^\n\r]{3,100})/gi,
      /(?:Proprietor|Owner|Director)\s*(?:Name)?[:\s]*([^\n\r]{3,80})/gi
    ];

    for (const pattern of businessNamePatterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        const name = match[1].replace(/^[:\s]+/, '').trim();
        if (name.length > 2 && name.length < 100) {
          extractedFields.businessName = name;
          console.log('Universal extraction found Business Name:', extractedFields.businessName);
          break;
        }
      }
    }

    // Address extraction - Enhanced patterns to prevent truncation and capture complete addresses
    const addressPatterns = [
      /(?:Address|Registered\s*Address|Business\s*Address|Principal\s*Place)[:\s]*([\s\S]*?)(?=\n{2,}|[A-Z][a-z]+:|\z)/gi,
      /(?:Address|Registered\s*Address)[:\s]*([\s\S]*?)(?=\n{2,}|[A-Z][a-z]+:|\z)/gi,
      /Address[:\s]*([\s\S]*?)(?=\n{2,}|[A-Z][a-z]+:|\z)/gi,
      /(\d{1,5}[\s,]+[A-Za-z][^\n\r]{20,300}\d{6})/gi,  // Longer capture around pincode
      /([\s\S]*?\d{6}[\s\w\,\.\(\)]*)(?=\n{2,}|[A-Z][a-z]+:|\z)/gi,  // Capture complete address with pincode
      /(?:Plant|Office)\s*(?:Address)?[:\s]*([\s\S]*?)(?=\n{2,}|[A-Z][a-z]+:|\z)/gi
    ];

    for (const pattern of addressPatterns) {
      const matches = [...text.matchAll(pattern)];
      for (const match of matches) {
        let addr = match[1] || match[0];

        // Clean the address
        addr = addr
          .replace(/^(?:Address|Registered\s*Address|Business\s*Address|Principal\s*Place|Plant|Office)[:\s]*/i, '')
          .replace(/\s+/g, ' ')  // Normalize whitespace
          .trim();

        // Ensure we have a substantial address with PIN code
        if (addr.length > 20 && /\d{6}/.test(addr) && !addr.toLowerCase().includes('udyam')) {
          extractedFields.address = addr;
          console.log('Universal extraction found Address:', extractedFields.address);
          break;
        }
      }
      if (extractedFields.address) break;
    }

    // Date extraction - Enhanced patterns for real documents with comprehensive coverage
    const datePatterns = [
      /(?:Date\s*of\s*(?:Registration|Issue|Incorporation)|Registration\s*Date|Issue\s*Date)[:\s]*(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4})/gi,
      /(?:Date\s*of\s*Incorporation)[:\s]*(\d{4}-\d{2}-\d{2})/gi,  // YYYY-MM-DD format
      /(?:Date\s*of\s*Incorporation)[:\s]*(\d{2}-\d{2}-\d{4})/gi,  // DD-MM-YYYY format
      /(?:Incorporation\s*Date)[:\s]*(\d{4}-\d{2}-\d{2}|\d{2}[\/\-]\d{2}[\/\-]\d{4})/gi,
      /\b(\d{4}-\d{2}-\d{2})\b/g,  // Standalone YYYY-MM-DD
      /\b(\d{2}[\/\-]\d{2}[\/\-]\d{4})\b/g,
      /\b(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})\b/g,
      /date[\s\S]*?(\d{4}-\d{2}-\d{2}|\d{2}[\/\-]\d{2}[\/\-]\d{4})/gi
    ];

    // Extract all dates and select the most relevant one
    const datesFound: string[] = [];
    for (const pattern of datePatterns) {
      const matches = text.match(pattern);
      if (matches) {
        datesFound.push(...matches.map(m => (m[1] || m).trim()));
      }
    }

    // Select the most likely incorporation date (filter and prioritize)
    if (datesFound.length > 0) {
      const validDates = datesFound.filter(date => {
        // Try to extract year
        const yearMatch = date.match(/(?:^|\D)(\d{4})(?:$|\D)/);
        const year = yearMatch ? parseInt(yearMatch[1]) : null;

        // Validate year range
        return year && year >= 1900 && year <= new Date().getFullYear() + 5;
      });

      if (validDates.length > 0) {
        extractedFields.registrationDate = validDates[0];
        console.log('Universal extraction found Date:', extractedFields.registrationDate);
      }
    }

    // State extraction from GSTIN (first 2 digits are state code)
    if (extractedFields.gstin) {
      const stateCode = parseInt(extractedFields.gstin.substring(0, 2));
      const stateNames: Record<number, string> = {
        1: 'Jammu & Kashmir', 2: 'Himachal Pradesh', 3: 'Punjab', 4: 'Chandigarh',
        5: 'Uttarakhand', 6: 'Haryana', 7: 'Delhi', 8: 'Rajasthan', 9: 'Uttar Pradesh',
        10: 'Bihar', 11: 'Sikkim', 12: 'Arunachal Pradesh', 13: 'Nagaland',
        14: 'Manipur', 15: 'Mizoram', 16: 'Tripura', 17: 'Meghalaya', 18: 'Assam',
        19: 'West Bengal', 20: 'Jharkhand', 21: 'Odisha', 22: 'Chhattisgarh',
        23: 'Madhya Pradesh', 24: 'Gujarat', 25: 'Daman & Diu', 26: 'Dadra & Nagar Haveli',
        27: 'Maharashtra', 28: 'Andhra Pradesh', 29: 'Karnataka', 30: 'Goa',
        31: 'Lakshadweep', 32: 'Kerala', 33: 'Tamil Nadu', 34: 'Puducherry',
        35: 'Andaman & Nicobar', 36: 'Telangana', 37: 'Andhra Pradesh'
      };
      if (stateNames[stateCode]) {
        extractedFields.state = stateNames[stateCode];
        console.log('Derived State from GSTIN:', extractedFields.state);
      }
    }

    // IFSC Code extraction - Enhanced patterns for real documents including spaced formats
    const ifscPatterns = [
      /(?:IFSC|IFSC\s*Code|IFS\s*Code)[:\s]*([A-Z]{4}0[A-Z0-9]{6})/gi,
      /IFSC[:\s]*([A-Z]{4}0[A-Z0-9]{6})/gi,
      /\b([A-Z]{4}0[A-Z0-9]{6})\b/gi,
      /(?:Bank\s*)?[A-Z]{4}\s*0\s*[A-Z0-9]{6}/gi,  // Handle spaced IFSC like "HDFC 0 001456"
      /([A-Z]{4})\s*0\s*([A-Z0-9]{6})/gi,  // Handle separated IFSC parts
      /([A-Z]{4})\s*(\d)\s*(\d{5,6})/gi,  // Handle format like "HDFC 0 001456"
      /(?:IFSC|Code)[:\s]*([A-Z]{4}\s*\d\s*\d{5,6})/gi  // Handle labeled spaced formats
    ];

    for (const pattern of ifscPatterns) {
      const matches = [...text.matchAll(pattern)];
      for (const match of matches) {
        let ifsc = '';

        // Handle different match formats
        if (match.length >= 4 && match[1] && match[2] && match[3]) {
          // Format: "HDFC" + "0" + "001456" = "HDFC0001456"
          ifsc = (match[1] + match[2] + match[3]).replace(/\s/g, '').toUpperCase();
        } else if (match.length >= 3 && match[1] && match[2]) {
          // Format: "HDFC" + "0001456" = "HDFC0001456"
          ifsc = (match[1] + '0' + match[2]).replace(/\s/g, '').toUpperCase();
        } else {
          // Standard format
          ifsc = (match[1] || match[0]).replace(/^(?:IFSC|IFSC\s*Code|IFS\s*Code)[:\s]*/i, '').replace(/\s+/g, '').trim().toUpperCase();
        }

        // Validate IFSC format: 4 letters + 0 + 6 alphanumeric (11 chars total)
        if (/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc) && ifsc.length === 11) {
          extractedFields.ifscCode = ifsc;
          console.log('Universal extraction found IFSC:', extractedFields.ifscCode);
          break;
        }
      }
      if (extractedFields.ifscCode) break;
    }

    // Bank Account Number extraction - Enhanced patterns for real documents
    const bankAccountPatterns = [
      /(?:Bank\s*Account\s*No\.?|Account\s*No\.?|Account\s*Number)[:\s]*\([^)]+\)[:\s]*([0-9]{9,18})/gi,
      /\([A-Z]+\)[:\s]*([0-9]{9,18})/gi,
      /Account[:\s]+([0-9]{11,18})\b/gi,
      /(?:HDFC|SBI|ICICI|AXIS)[:\s]*([0-9]{9,18})/gi,  // Bank-specific patterns
      /No\.\s*[:\s]*([0-9]{9,18})/gi,  // Handle "No.: 50200987654" format
      /(?:HDFC|ICICI|SBI|AXIS)[\s\S]*?([0-9]{9,18})/gi,  // Bank name followed by account
      /\b([0-9]{9,18})\b/gi  // Generic pattern as last resort - ADDED 'i' flag for consistency
    ];

    const seenAccounts = new Set<string>();
    for (const pattern of bankAccountPatterns) {
      const matches = [...text.matchAll(pattern)];
      for (const match of matches) {
        let account = match[1] || match[0];
        account = account.replace(/\D/g, '');  // Remove non-digits

        // Validate account number and avoid false positives
        if (/^[0-9]{9,18}$/.test(account) &&
          account !== extractedFields.pincode &&
          account.length !== 6 &&  // Not a pincode
          account.length !== 10 &&  // Not a phone number
          account.length !== 11 &&  // Not IFSC
          !seenAccounts.has(account) &&
          !account.startsWith('00') &&  // Exclude obviously invalid accounts
          !account.startsWith('1111')) {  // Exclude placeholder accounts
          seenAccounts.add(account);
          extractedFields.bankAccountNumber = account;
          console.log('Universal extraction found Bank Account:', extractedFields.bankAccountNumber);
          break;
        }
      }
      if (extractedFields.bankAccountNumber) break;
    }

    console.log('Universal extraction completed. Fields found:', Object.keys(extractedFields));

    // GST extraction - Enhanced patterns for real GST certificates
    if (documentType === 'GST') {
      // More flexible GST patterns
      const gstPatterns = [
        /\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1}\b/i, // Standard GST
        /\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[1-9A-Z]{1}[Z]{1}[A-Z\d]{1}\b/i, // Alternative
        /\bGSTIN[\/\-\s]*[:]*\s*(\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}[Z]{1}[A-Z\d]{1})\b/i, // With GSTIN label
        /\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{3}\b/i // Shorter variations
      ];

      for (const pattern of gstPatterns) {
        const match = text.match(pattern);
        if (match) {
          extractedFields.gstNumber = match[1] || match[0];
          extractedFields.gstin = extractedFields.gstNumber;
          console.log('Found GST number:', extractedFields.gstNumber);
          break;
        }
      }

      // Enhanced name extraction patterns
      const namePatterns = [
        /(?:Legal Name|Trade Name|Business Name|Name of Business|Entity Name)[:\s]*([^\n\r]{3,100})/i,
        /(?:Legal Name|Trade Name|Business Name)[:\s]*([^\n\r]{3,100})/i,
        /Name[:\s]*([^\n\r]{3,100})/i,
        /^([A-Z][^\n\r]{5,80})$/m  // First line might be business name
      ];

      for (const pattern of namePatterns) {
        const match = text.match(pattern);
        if (match && match[1] && match[1].trim().length > 2) {
          extractedFields.businessName = match[1].trim();
          extractedFields.legalName = match[1].trim();
          console.log('Found business name:', extractedFields.businessName);
          break;
        }
      }

      // Enhanced address extraction
      const addressPatterns = [
        /(?:Address|Registered Address|Principal Place|Place of Business)[:\s]*([^\n\r]{10,200})/i,
        /(?:Address|Registered Address)[:\s]*([^\n\r]{10,200})/i,
        /Address[:\s]*([^\n\r]{10,200})/i,
        /(\d{1,5}[,\s]+(?:road|street|lane|nagar|colony|sector|block|plot)[^\n\r]{10,150})/i
      ];

      for (const pattern of addressPatterns) {
        const match = text.match(pattern);
        if (match && match[1] && match[1].trim().length > 5) {
          extractedFields.address = match[1].trim();
          console.log('Found address:', extractedFields.address);
          break;
        }
      }

      // Enhanced date extraction
      const datePatterns = [
        /(?:Registration Date|Date of Registration|Issue Date)[:\s]*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/i,
        /(?:Registration Date|Date of Registration)[:\s]*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/i,
        /(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/i,
        /(\d{2}[\/\-]\d{2}[\/\-]\d{4})/i
      ];

      for (const pattern of datePatterns) {
        const match = text.match(pattern);
        if (match) {
          extractedFields.registrationDate = match[1] || match[0];
          console.log('Found registration date:', extractedFields.registrationDate);
          break;
        }
      }

      // Constitution/Status extraction
      const constitutionMatch = text.match(/(?:Constitution|Status|Business Type)[:\s]*([^\n\r]{3,50})/i);
      if (constitutionMatch) {
        extractedFields.constitution = constitutionMatch[1].trim();
        console.log('Found constitution:', extractedFields.constitution);
      }

      // Create business info
      businessInfo = {
        businessName: extractedFields.businessName || extractedFields.legalName || 'GST Registered Business',
        gstNumber: extractedFields.gstNumber,
        address: extractedFields.address || 'Business Address',
        businessType: extractedFields.constitution || 'Retail',
        industry: 'General',
        description: `GST registered business${extractedFields.gstNumber ? ` with GSTIN ${extractedFields.gstNumber}` : ''}${extractedFields.constitution ? ` (${extractedFields.constitution})` : ''}`,
        confidence: extractedFields.gstNumber ? 0.9 : 0.7
      };
    }

    // PAN extraction - Enhanced for real PAN cards
    if (documentType === 'PAN') {
      // More flexible PAN patterns
      const panPatterns = [
        /\b[A-Z]{5}\d{4}[A-Z]{1}\b/, // Standard PAN
        /\bPAN[\/\-\s]*[:]*\s*([A-Z]{5}\d{4}[A-Z]{1})\b/i, // With PAN label
        /\b[A-Z]{3}[A-Z\d]{1}[A-Z]{1}\d{4}[A-Z]{1}\b/, // Alternative formats
        /\b\d{4}[A-Z]{5}[A-Z]{1}\b/ // Sometimes reversed in text
      ];

      for (const pattern of panPatterns) {
        const match = text.match(pattern);
        if (match) {
          extractedFields.panNumber = match[1] || match[0];
          extractedFields.pan = extractedFields.panNumber;
          console.log('Found PAN number:', extractedFields.panNumber);
          break;
        }
      }

      // Enhanced name extraction
      const namePatterns = [
        /(?:Name|Cardholder|Name of Cardholder|Holder Name)[:\s]*([^\n\r]{3,80})/i,
        /(?:Name|Cardholder)[:\s]*([^\n\r]{3,80})/i,
        /Name[:\s]*([^\n\r]{3,80})/i
      ];

      for (const pattern of namePatterns) {
        const match = text.match(pattern);
        if (match && match[1] && match[1].trim().length > 2) {
          extractedFields.name = match[1].trim();
          extractedFields.cardholderName = match[1].trim();
          console.log('Found cardholder name:', extractedFields.name);
          break;
        }
      }

      // Father's name extraction
      const fatherPatterns = [
        /(?:Father|Father's Name|Father Name)[:\s]*([^\n\r]{3,80})/i,
        /(?:Father|Father's)[:\s]*([^\n\r]{3,80})/i
      ];

      for (const pattern of fatherPatterns) {
        const match = text.match(pattern);
        if (match && match[1] && match[1].trim().length > 2) {
          extractedFields.fatherName = match[1].trim();
          console.log('Found father name:', extractedFields.fatherName);
          break;
        }
      }

      // Date of birth extraction
      const dobPatterns = [
        /(?:DOB|Date of Birth|Birth Date)[:\s]*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/i,
        /(?:DOB|Date of Birth)[:\s]*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/i,
        /(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/i
      ];

      for (const pattern of dobPatterns) {
        const match = text.match(pattern);
        if (match) {
          extractedFields.dateOfBirth = match[1] || match[0];
          console.log('Found date of birth:', extractedFields.dateOfBirth);
          break;
        }
      }

      // Address extraction for PAN cards
      const addressPatterns = [
        /(?:Address|Communication Address)[:\s]*([^\n\r]{10,150})/i,
        /Address[:\s]*([^\n\r]{10,150})/i
      ];

      for (const pattern of addressPatterns) {
        const match = text.match(pattern);
        if (match && match[1] && match[1].trim().length > 5) {
          extractedFields.address = match[1].trim();
          console.log('Found PAN address:', extractedFields.address);
          break;
        }
      }

      // Create business info
      businessInfo = {
        businessName: extractedFields.name || extractedFields.cardholderName || 'Individual Business',
        panNumber: extractedFields.panNumber,
        address: extractedFields.address || 'PAN Card Address',
        businessType: 'Individual',
        industry: 'General',
        description: `PAN card holder${extractedFields.name ? `: ${extractedFields.name}` : ''}${extractedFields.panNumber ? ` (PAN: ${extractedFields.panNumber})` : ''}`,
        confidence: extractedFields.panNumber ? 0.9 : 0.7
      };
    }

    // FSSAI extraction
    if (documentType === 'FSSAI') {
      const fssaiMatch = text.match(/\b\d{14}\b/);
      if (fssaiMatch) {
        extractedFields.fssaiNumber = fssaiMatch[0];
        extractedFields.licenseNumber = fssaiMatch[0];
      }

      const nameMatch = text.match(/(?:Licensee Name|Business Name)[:\s]*([^\n\r]{1,100})/i);
      if (nameMatch) {
        extractedFields.licenseeName = nameMatch[1].trim();
        extractedFields.businessName = nameMatch[1].trim();
      }

      const validityMatch = text.match(/(?:Valid|Validity)[\s]*(?:Till|Upto)[:\s]*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i);
      if (validityMatch) {
        extractedFields.validityDate = validityMatch[1];
      }

      // Create business info
      businessInfo = {
        businessName: extractedFields.businessName || extractedFields.licenseeName || 'FSSAI Licensed Business',
        address: 'FSSAI License Address',
        businessType: 'Food Service',
        industry: 'Food & Beverages',
        description: `FSSAI licensed food business with license ${extractedFields.fssaiNumber || 'unknown'}`,
        confidence: 0.7
      };
    }

    // Shop License extraction
    if (documentType === 'SHOP_LICENSE') {
      const licenseMatch = text.match(/(?:License|Registration)[\s]*No[.\s:]*([A-Z0-9\/\-]+)/i);
      if (licenseMatch) {
        extractedFields.licenseNumber = licenseMatch[1];
      }

      const shopMatch = text.match(/(?:Shop|Business)[\s]*Name[:\s]*([^\n\r]{1,100})/i);
      if (shopMatch) {
        extractedFields.shopName = shopMatch[1].trim();
        extractedFields.businessName = shopMatch[1].trim();
      }

      const addressMatch = text.match(/(?:Address|Location)[:\s]*([^\n\r]{10,200})/i);
      if (addressMatch) {
        extractedFields.address = addressMatch[1].trim();
      }

      const validityMatch = text.match(/(?:Valid|Validity)[\s]*Till[:\s]*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i);
      if (validityMatch) {
        extractedFields.validityDate = validityMatch[1];
      }

      // Create business info
      businessInfo = {
        businessName: extractedFields.businessName || extractedFields.shopName || 'Licensed Business',
        address: extractedFields.address || 'Business Address',
        businessType: 'Retail',
        industry: 'General',
        description: `Licensed retail business with license ${extractedFields.licenseNumber || 'unknown'}`,
        confidence: 0.7
      };
    }

    // UDYAM Certificate extraction (for udyam_kyc.pdf) - Very specific patterns for real certificates
    if (documentType === 'OTHER' || text.toLowerCase().includes('udyam') || text.toLowerCase().includes('msme')) {
      console.log('Processing UDYAM/MSME document');

      // UDYAM number patterns - Very specific for real certificates
      const udyamPatterns = [
        /UDYAM\s*Registration\s*No\.?[:\s]*([A-Z]{2}-\d{2}-\d{7})/gi,  // Exact format from your sample
        /UDYAM[-\s]?([A-Z]{2})[-\s]?(\d{2})[-\s]?(\d{7})\b/gi,
        /\bUDYAM[\/\-\s]*([A-Z]{2})[\/\-\s]*(\d{2})[\/\-\s]*(\d{7})\b/i,
        /\b([A-Z]{2}[\/\-]\d{2}[\/\-]\d{7})\b/i,
        /\b(\w{2}\d{9})\b/i
      ];

      for (const pattern of udyamPatterns) {
        const match = text.match(pattern);
        if (match) {
          extractedFields.udyamNumber = match[1] ? `${match[1]}-${match[2]}-${match[3]}` : (match[1] || match[0]);
          extractedFields.registrationNumber = extractedFields.udyamNumber;
          console.log('Found UDYAM number:', extractedFields.udyamNumber);
          break;
        }
      }

      // Enterprise/Business name - very flexible patterns
      const namePatterns = [
        /(?:Enterprise|Business|Company|Firm)\s*Name[\/\\-\s]*[:]*\s*([^\n\r]{3,100})/i,
        /Name\s*of\s*(?:Enterprise|Business|Company|Firm)[\/\\-\s]*[:]*\s*([^\n\r]{3,100})/i,
        /(?:Proprietor|Owner|Director)[\/\\-\s]*[:]*\s*([^\n\r]{3,100})/i,
        /^([A-Z][^\.\n\r]{5,80})$/m,  // First line might be business name
        /([A-Z][^\.\n\r]{5,80})(?:\n|\r|$)/m,  // Any line starting with capital letter
        /(?:Name of Enterprise|Name of Business)[:\s]*([\w\s&.,'"\-]{3,100})/i,  // Udyam specific
        /(?:Enterprise\/Business Name)[:\s]*([\w\s&.,'"\-]{3,100})/i  // Udyam specific
      ];

      for (const pattern of namePatterns) {
        const match = text.match(pattern);
        if (match && match[1] && match[1].trim().length > 2) {
          extractedFields.businessName = match[1].trim();
          extractedFields.enterpriseName = match[1].trim();
          console.log('Found business name:', extractedFields.businessName);
          break;
        }
      }

      // Major Activity
      const majorActivityMatch = text.match(/(?:Major Activity|Primary Activity|Business Activity)[:\s]*([\w\s&.,'"\-]{3,50})/i);
      if (majorActivityMatch) {
        extractedFields.majorActivity = majorActivityMatch[1].trim();
        console.log('Found major activity:', extractedFields.majorActivity);
      }

      // Enterprise Type - Very specific pattern
      const enterpriseTypeMatch = text.match(/(?:Enterprise Type|Type of Enterprise)[:\s]*([A-Za-z]+)/i);
      if (enterpriseTypeMatch) {
        extractedFields.enterpriseType = enterpriseTypeMatch[1].trim();
        console.log('Found enterprise type:', extractedFields.enterpriseType);
      }

      // Bank Account
      const bankAccountMatch = text.match(/(?:Bank Account|Account No\.?|Account Number)[:\s]*([\w\s\-]{10,30})/i);
      if (bankAccountMatch) {
        extractedFields.bankAccount = bankAccountMatch[1].trim();
        console.log('Found bank account:', extractedFields.bankAccount);
      }

      // IFSC Code - Fixed to capture 11 characters
      const ifscMatch = text.match(/(?:IFSC Code|IFSC|IFS Code)[:\s]*([A-Z]{4}0[A-Z0-9]{6})/i);
      if (ifscMatch) {
        const potentialIfsc = ifscMatch[1].trim().toUpperCase();
        // Only update if current is empty or less than 11 characters
        if (!extractedFields.ifscCode || extractedFields.ifscCode.length < 11) {
          extractedFields.ifscCode = potentialIfsc;
          console.log('Found IFSC code in UDYAM section:', extractedFields.ifscCode);
        }
      }

      // Address patterns - Fixed to capture fuller strings including multi-line
      const udyamAddressPatterns = [
        /(?:Address|Registered\s*Address|Business\s*Address|Location|Plant\/Office Address)[\/\-\s]*[:]*\s*([^:]+?(?=\s*(?:\d{6}|[A-Z][a-z]+:|$)))/i,
        /Address[\/\-\s]*[:]*\s*([^\n\r]{10,250})/i
      ];

      for (const pattern of udyamAddressPatterns) {
        const match = text.match(pattern);
        if (match && match[1] && match[1].trim().length > 5) {
          let addr = match[1].trim().replace(/\s+/g, ' ');
          // Only update if current is short or potentially incomplete
          if (!extractedFields.address || extractedFields.address.length < addr.length) {
            extractedFields.address = addr;
            console.log('Found address in UDYAM section:', extractedFields.address);
          }
          break;
        }
      }

      // Date patterns - very flexible
      const datePatterns = [
        /(?:Date\s*of\s*(?:Incorporation|Registration|Issue|Certificate))[\/\-\s]*[:]*\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/i,
        /(?:Registration|Issue)\s*Date[\/\-\s]*[:]*\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/i,
        /(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/i,
        /(\d{2}[\/\-]\d{2}[\/\-]\d{4})/i
      ];

      for (const pattern of datePatterns) {
        const match = text.match(pattern);
        if (match) {
          extractedFields.registrationDate = match[1] || match[0];
          console.log('Found registration date:', extractedFields.registrationDate);
          break;
        }
      }

      // PAN Number
      const panMatch = text.match(/\b[A-Z]{5}\d{4}[A-Z]{1}\b/);
      if (panMatch) {
        extractedFields.panNumber = panMatch[0];
        console.log('Found PAN number:', extractedFields.panNumber);
      }

      // GST Number - Use already extracted universal GSTIN if available
      if (!extractedFields.gstin) {
        const gstPatterns = [
          /(?:GSTIN|GST|Tax ID|Tax Identification)[\s:]*([0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z][Z][0-9A-Z])/i,
          /\b(\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d][Z][A-Z\d])\b/i,
          /\b(\d{2}[A-Z]{5}\d{4}[A-Z]{3})\b/i
        ];

        for (const pattern of gstPatterns) {
          const match = text.match(pattern);
          if (match && match[1]) {
            extractedFields.gstNumber = match[1];
            extractedFields.gstin = match[1];
            console.log('Found GST number in UDYAM section:', extractedFields.gstNumber);
            break;
          }
        }
      }

      // DIC or other codes
      const dicMatch = text.match(/(?:DIC|MSME|DIPP|SSI)[\/\-\s]*[:]*\s*([^\n\r]{1,50})/i);
      if (dicMatch) {
        extractedFields.dic = dicMatch[1].trim();
        console.log('Found DIC/MSME code:', extractedFields.dic);
      }

      // Create business info for UDYAM
      if (Object.keys(extractedFields).length > 2) {  // If we found more than just basic fields
        businessInfo = {
          businessName: extractedFields.businessName || 'UDYAM Registered Business',
          gstNumber: extractedFields.gstNumber,
          panNumber: extractedFields.panNumber,
          address: extractedFields.address || 'Business Address',
          businessType: 'MSME',
          industry: 'General',
          description: `UDYAM registered micro, small, or medium enterprise${extractedFields.udyamNumber ? ` with registration ${extractedFields.udyamNumber}` : ''}`,
          confidence: 0.9
        };
        console.log('Created business info:', businessInfo);
      }
    }

    // Generic extraction for any document type - very comprehensive
    console.log('Starting generic extraction, current fields:', Object.keys(extractedFields).length);

    // Extract names - very broad patterns
    if (!extractedFields.businessName) {
      const namePatterns = [
        /(?:company|business|enterprise|firm|organization|entity)\s*name[\/\-\s]*[:]*\s*([^\n\r]{2,100})/i,
        /(?:name|title|heading)[\/\-\s]*[:]*\s*([^\n\r]{2,100})/i,
        /(?:proprietor|owner|director|partner)[\/\-\s]*[:]*\s*([^\n\r]{2,100})/i,
        /^([A-Z][^.\n\r]{3,80})$/m,  // First line might be business name
        /([A-Z][^.\n\r]{3,80})(?:\n|\r|$)/m,  // Any line starting with capital letter
        /([A-Z][a-z]+\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/g  // Proper names
      ];

      for (const pattern of namePatterns) {
        const matches = text.match(pattern);
        if (matches) {
          for (const match of matches) {
            const name = (pattern === namePatterns[0] || pattern === namePatterns[1] || pattern === namePatterns[2]) ?
              match.replace(/^(?:company|business|enterprise|firm|organization|entity)\s*name[\/\-\s]*[:]*\s*/i, '').replace(/^(?:name|title|heading)[\/\-\s]*[:]*\s*/i, '').replace(/^(?:proprietor|owner|director|partner)[\/\-\s]*[:]*\s*/i, '') :
              match;
            if (name && name.trim().length > 2 && name.trim().length < 100) {
              extractedFields.businessName = name.trim();
              console.log('Found generic business name:', extractedFields.businessName);
              break;
            }
          }
          if (extractedFields.businessName) break;
        }
      }
    }

    // Extract any identification numbers
    if (!extractedFields.registrationNumber) {
      const numberPatterns = [
        /\b[A-Z]{2,}[\-\/]?\d[\d\/\-]{5,}\b/g,  // Like XX-123456
        /\b\d{2}[A-Z]{3,}\d{4,}\b/g,  // Like 12ABC1234
        /\b[A-Z]{3,}\d{6,}\b/g,  // Like ABC123456
        /\b\d{10,14}\b/g  // Long numbers like phone or registration
      ];

      for (const pattern of numberPatterns) {
        const matches = text.match(pattern);
        if (matches && matches.length > 0) {
          // Filter out obvious non-registration numbers
          const validNumbers = matches.filter(num =>
            !/^\d{10}$/.test(num) &&  // Not 10-digit phone
            !/^\d{12}$/.test(num) &&  // Not Aadhaar
            num.length >= 6
          );
          if (validNumbers.length > 0) {
            extractedFields.registrationNumber = validNumbers[0];
            console.log('Found generic registration number:', extractedFields.registrationNumber);
            break;
          }
        }
      }
    }

    // Extract addresses - very comprehensive
    if (!extractedFields.address) {
      const addressPatterns = [
        /(?:address|location|registered\s*address|business\s*address|correspondence\s*address)[\/\-\s]*[:]*\s*([^\n\r]{8,200})/i,
        /(?:office|headquarters|branch)[\/\-\s]*[:]*\s*([^\n\r]{8,200})/i,
        /(\d{1,5}[,\s]+(?:road|street|lane|nagar|colony|sector|block|plot)[^\n\r]{10,150})/i,
        /(\d{1,5}[,\s]+[A-Z][^\n\r]{15,150})/i,
        /([A-Z][^\n\r]*\d{6}[^\n\r]*)/i  // Address with pincode
      ];

      for (const pattern of addressPatterns) {
        const match = text.match(pattern);
        if (match && match[1] && match[1].trim().length > 7) {
          extractedFields.address = match[1].trim();
          console.log('Found generic address:', extractedFields.address);
          break;
        }
      }
    }

    // Extract dates
    if (!extractedFields.registrationDate) {
      const datePatterns = [
        /(?:date|dated)[\/\-\s]*[:]*\s*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/i,
        /(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/i,
        /(\d{2}[\/\-]\d{2}[\/\-]\d{4})/i,
        /(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\s+\d{4})/i
      ];

      for (const pattern of datePatterns) {
        const match = text.match(pattern);
        if (match) {
          extractedFields.registrationDate = match[1] || match[0];
          console.log('Found generic date:', extractedFields.registrationDate);
          break;
        }
      }
    }

    // Phone and email already extracted by universal extraction above
    // No need to re-extract

    console.log('Generic extraction completed, total fields found:', Object.keys(extractedFields).length);

    // Ensure we always have at least some basic extracted fields
    if (Object.keys(extractedFields).length === 0) {
      // Add basic document information
      extractedFields.documentType = documentType;
      extractedFields.processingDate = new Date().toISOString();
      extractedFields.textLength = text.length;
      extractedFields.hasText = text.trim().length > 0;
    }

    // Deduplicate fields - remove duplicate field names
    // Priority: keep standardized names (gstin over gstNumber, panNumber over pan)
    const deduplicatedFields: Record<string, any> = {};
    const fieldPriority: Record<string, string[]> = {
      'gstin': ['gstin', 'gstNumber'],  // Keep gstin, remove gstNumber
      'panNumber': ['panNumber', 'pan'],  // Keep panNumber, remove pan
      'udyamNumber': ['udyamNumber', 'registrationNumber'],  // Keep udyamNumber
      'businessName': ['businessName', 'enterpriseName', 'legalName'],  // Keep businessName
    };

    // First, add all non-duplicate fields
    for (const [key, value] of Object.entries(extractedFields)) {
      let isDuplicate = false;

      // Check if this field is a duplicate of a higher-priority field
      for (const [primaryKey, duplicates] of Object.entries(fieldPriority)) {
        if (duplicates.includes(key) && key !== primaryKey) {
          // This is a duplicate, check if primary exists
          if (extractedFields[primaryKey]) {
            isDuplicate = true;
            console.log(`Removing duplicate field: ${key} (keeping ${primaryKey})`);
            break;
          }
        }
      }

      if (!isDuplicate) {
        deduplicatedFields[key] = value;
      }
    }

    return {
      businessInfo,
      documentType: documentType as any,
      extractedFields: deduplicatedFields,
      summary: `Basic extraction completed for ${documentType} document. Found ${Object.keys(deduplicatedFields).length} unique fields.`,
      confidence: Math.max(0.5, Object.keys(deduplicatedFields).length > 0 ? 0.7 : 0.4)
    };
  }

  async generateProductDescription(
    businessInfo: BusinessInfo,
    productCategory: string,
    imageAnalysis?: any
  ): Promise<string> {
    try {
      if (!this.openai) {
        return this.basicProductDescription(businessInfo, productCategory, imageAnalysis);
      }

      const prompt = `
Generate a compelling product description for a ${productCategory} product from ${businessInfo.businessName}.

Business Context:
- Business: ${businessInfo.businessName}
- Type: ${businessInfo.businessType}
- Industry: ${businessInfo.industry}
- Description: ${businessInfo.description}

${imageAnalysis ? `Image Analysis: ${JSON.stringify(imageAnalysis)}` : ''}

Write a detailed, SEO-friendly product description (100-200 words) that highlights quality, uniqueness, and appeals to customers. Include relevant keywords for e-commerce.
`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4',
        messages: [
          {
            role: 'system',
            content: 'You are a professional product description writer for e-commerce platforms.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 300
      });

      return response.choices[0].message.content || this.basicProductDescription(businessInfo, productCategory, imageAnalysis);
    } catch (error) {
      console.error('Product description generation failed:', error);
      return this.basicProductDescription(businessInfo, productCategory, imageAnalysis);
    }
  }

  private basicProductDescription(
    businessInfo: BusinessInfo,
    productCategory: string,
    imageAnalysis?: any
  ): string {
    return `Premium ${productCategory} from ${businessInfo.businessName}. ${businessInfo.description}. High-quality product perfect for your needs. Trusted ${businessInfo.businessType} business with excellent customer service.`;
  }

  async classifyBusinessIndustry(description: string): Promise<{
    industry: string;
    businessType: string;
    keywords: string[];
  }> {
    try {
      if (!this.openai) {
        return this.basicBusinessClassification(description);
      }

      const prompt = `
Analyze this business description and classify the industry and business type:

"${description}"

Return JSON with:
{
  "industry": "primary industry sector",
  "businessType": "retail/manufacturing/service/etc",
  "keywords": ["relevant", "keywords", "for", "business"]
}
`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.1,
        max_tokens: 200
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');

      return {
        industry: result.industry || 'General',
        businessType: result.businessType || 'Retail',
        keywords: result.keywords || []
      };
    } catch (error) {
      console.error('Business classification failed:', error);
      return this.basicBusinessClassification(description);
    }
  }

  private basicBusinessClassification(description: string): {
    industry: string;
    businessType: string;
    keywords: string[];
  } {
    const lowerDesc = description.toLowerCase();

    if (lowerDesc.includes('food') || lowerDesc.includes('restaurant') || lowerDesc.includes('catering')) {
      return {
        industry: 'Food & Beverages',
        businessType: 'Retail',
        keywords: ['food', 'beverage', 'restaurant', 'catering']
      };
    }

    if (lowerDesc.includes('fashion') || lowerDesc.includes('clothing') || lowerDesc.includes('apparel')) {
      return {
        industry: 'Fashion & Lifestyle',
        businessType: 'Retail',
        keywords: ['fashion', 'clothing', 'apparel', 'lifestyle']
      };
    }

    return {
      industry: 'General',
      businessType: 'Retail',
      keywords: ['general', 'products', 'services']
    };
  }
}

// HSN Code Mapping for ONDC Categories
export const HSN_CODE_MAPPING: Record<string, string> = {
  // Fashion & Lifestyle
  'Fashion & Lifestyle': '6101',
  'Fashion': '6201',
  'Apparel': '6201',
  'Clothing': '6201',
  'Footwear': '6402',
  'Shoes': '6402',
  'Jewelry': '7113',
  'Watches': '9101',
  'Accessories': '4202',
  'Bags': '4202',
  'Luggage': '4202',

  // Electronics
  'Electronics': '8517',
  'Electronics & Appliances': '8517',
  'Mobile Phones': '8517',
  'Smartphones': '8517',
  'Computers': '8471',
  'Laptops': '8471',
  'Tablets': '8471',
  'Televisions': '8528',
  'Audio Equipment': '8518',
  'Cameras': '9006',

  // Home & Living
  'Home & Garden': '9403',
  'Home & Decor': '9403',
  'Furniture': '9403',
  'Kitchen': '7323',
  'Kitchenware': '7323',
  'Home Appliances': '8516',
  'Appliances': '8516',
  'Lighting': '9405',
  'Bedding': '6302',
  'Curtains': '6303',

  // Food & Beverages
  'Food & Beverages': '1905',
  'Grocery': '1905',
  'Snacks': '1905',
  'Beverages': '2202',
  'Dairy': '0401',
  'Fruits': '0810',
  'Vegetables': '0709',
  'Spices': '0910',
  'Packaged Foods': '1905',

  // Health & Beauty
  'Health & Personal Care': '3304',
  'Beauty & Personal Care': '3304',
  'Cosmetics': '3304',
  'Skincare': '3304',
  'Haircare': '3305',
  'Health Supplements': '2106',
  'Medicines': '3004',

  // Sports & Outdoors
  'Sports & Fitness': '9506',
  'Sports Equipment': '9506',
  'Fitness': '9506',
  'Outdoor': '9506',
  'Camping': '9506',

  // Automotive
  'Automotive': '8708',
  'Car Accessories': '8708',
  'Bike Accessories': '8714',
  'Tyres': '4011',

  // Books & Media
  'Books & Media': '4901',
  'Books': '4901',
  'Stationery': '4820',
  'Office Supplies': '8472',

  // Toys & Games
  'Toys & Games': '9503',
  'Toys': '9503',
  'Games': '9504',
  'Board Games': '9504',
  'Video Games': '9504',

  // Baby & Kids
  'Baby Products': '9503',
  'Kids Clothing': '6111',
  'Baby Care': '9619',

  // Pet Supplies
  'Pet Supplies': '2309',
  'Pet Food': '2309',
  'Pet Accessories': '4201',

  // Default
  'General': '9999',
  'Others': '9999'
};

// Get HSN code for a category
export function getHSNCodeForCategory(category: string): string {
  if (!category) return '9999';

  // Direct match
  if (HSN_CODE_MAPPING[category]) {
    return HSN_CODE_MAPPING[category];
  }

  // Partial match
  const normalizedCategory = category.toLowerCase();
  for (const [key, hsn] of Object.entries(HSN_CODE_MAPPING)) {
    if (normalizedCategory.includes(key.toLowerCase()) ||
      key.toLowerCase().includes(normalizedCategory)) {
      return hsn;
    }
  }

  return '9999'; // Default HSN for unclassified goods
}

// Enhanced Bank Statement Parsing
export function extractBankDetails(text: string): Record<string, string> {
  const fields: Record<string, string> = {};

  // IFSC Code patterns - comprehensive
  const ifscPatterns = [
    /IFSC[:\s]*([A-Z]{4}0[A-Z0-9]{6})/i,
    /IFS[\s]?Code[:\s]*([A-Z]{4}0[A-Z0-9]{6})/i,
    /IFSC[\s]?NO[.:\s]*([A-Z]{4}0[A-Z0-9]{6})/i,
    /\b([A-Z]{4}0[A-Z0-9]{6})\b/  // Standalone IFSC pattern
  ];

  for (const pattern of ifscPatterns) {
    const match = text.match(pattern);
    if (match) {
      fields.ifscCode = match[1].toUpperCase();
      break;
    }
  }

  // MICR Code
  const micrMatch = text.match(/MICR[:\s]*(\d{9})/i);
  if (micrMatch) {
    fields.micrCode = micrMatch[1];
  }

  // Account Number patterns - comprehensive
  const accountPatterns = [
    /A\/C[\s]?(?:No\.?|Number)?[:\s]*(\d{9,18})/i,
    /Account[\s]?(?:No\.?|Number)?[:\s]*(\d{9,18})/i,
    /Acct[:\s]*(\d{9,18})/i,
    /Account[:\s]*(\d{9,18})/i,
    /(?:Savings|Current|Business)[\s]?A\/C[:\s]*(\d{9,18})/i
  ];

  for (const pattern of accountPatterns) {
    const match = text.match(pattern);
    if (match && !fields.accountNumber) {
      fields.accountNumber = match[1];
      break;
    }
  }

  // Bank Name - comprehensive list of Indian banks
  const bankNames = [
    'State Bank of India', 'SBI',
    'HDFC Bank', 'HDFC',
    'ICICI Bank', 'ICICI',
    'Axis Bank', 'Axis',
    'Punjab National Bank', 'PNB',
    'Bank of Baroda', 'BOB',
    'Canara Bank',
    'Union Bank of India', 'Union Bank',
    'Indian Bank',
    'Bank of India', 'BOI',
    'Central Bank of India',
    'Indian Overseas Bank', 'IOB',
    'UCO Bank',
    'Bank of Maharashtra',
    'Punjab & Sind Bank',
    'Yes Bank',
    'Kotak Mahindra Bank', 'Kotak',
    'IndusInd Bank',
    'Federal Bank',
    'IDFC First Bank', 'IDFC',
    'RBL Bank',
    'South Indian Bank',
    'Karur Vysya Bank', 'KVB',
    'City Union Bank', 'CUB',
    'Tamilnad Mercantile Bank', 'TMB',
    'Karnataka Bank',
    'Dhanlaxmi Bank',
    'Bandhan Bank',
    'AU Small Finance Bank',
    'Equitas Small Finance Bank',
    'Ujjivan Small Finance Bank'
  ];

  for (const bankName of bankNames) {
    if (text.includes(bankName)) {
      fields.bankName = bankName;
      break;
    }
  }

  // Branch
  const branchPatterns = [
    /Branch[:\s]*([A-Za-z\s,]+?)(?:\n|$|\.|,)/i,
    /Branch[\s]?Name[:\s]*([A-Za-z\s,]+?)(?:\n|$|\.|,)/i
  ];

  for (const pattern of branchPatterns) {
    const match = text.match(pattern);
    if (match && !fields.branch) {
      fields.branch = match[1].trim().replace(/\s+/g, ' ');
      break;
    }
  }

  // Account Holder Name
  const holderPatterns = [
    /Account[\s]?Holder[:\s]*([A-Za-z\s]+?)(?:\n|$|\.|,)/i,
    /Name[:\s]*([A-Za-z\s]+?)(?:\n|$|\.|,)/i,
    /Customer[\s]?Name[:\s]*([A-Za-z\s]+?)(?:\n|$|\.|,)/i
  ];

  for (const pattern of holderPatterns) {
    const match = text.match(pattern);
    if (match && !fields.accountHolderName) {
      fields.accountHolderName = match[1].trim();
      break;
    }
  }

  // Account Type
  const accountTypePatterns = [
    /Account[\s]?Type[:\s]*(Savings|Current|Business|Fixed Deposit|Recurring)/i,
    /(Savings|Current|Business)[\s]?Account/i
  ];

  for (const pattern of accountTypePatterns) {
    const match = text.match(pattern);
    if (match && !fields.accountType) {
      fields.accountType = match[1];
      break;
    }
  }

  // SWIFT Code for international transactions
  const swiftMatch = text.match(/SWIFT[:\s]*([A-Z]{6}[A-Z0-9]{2,5})/i);
  if (swiftMatch) {
    fields.swiftCode = swiftMatch[1].toUpperCase();
  }

  return fields;
}

// Generate PDF-like report content
export function generateComplianceReport(data: {
  businessName: string;
  gstin?: string;
  panNumber?: string;
  complianceScore: number;
  errors: string[];
  warnings: string[];
  products: number;
  mappedCategories: number;
}): string {
  const now = new Date().toLocaleString();

  return `
â•”â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•—
â•‘                 ONDC COMPLIANCE REPORT                         â•‘
â• â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•£
â•‘  Generated: ${now.padEnd(48)}â•‘
â•šâ•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
â”‚ BUSINESS INFORMATION                                           â”‚
â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
â”‚ Business Name: ${data.businessName.padEnd(47)}â”‚
â”‚ GSTIN:         ${(data.gstin || 'Not Provided').padEnd(47)}â”‚
â”‚ PAN:           ${(data.panNumber || 'Not Provided').padEnd(47)}â”‚
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜

â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
â”‚ COMPLIANCE SUMMARY                                             â”‚
â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
â”‚ Overall Score:    ${String(data.complianceScore + '%').padEnd(44)}â”‚
â”‚ Products:         ${String(data.products).padEnd(44)}â”‚
â”‚ Mapped Categories:${String(data.mappedCategories).padEnd(44)}â”‚
â”‚ Errors:           ${String(data.errors.length).padEnd(44)}â”‚
â”‚ Warnings:         ${String(data.warnings.length).padEnd(44)}â”‚
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜

${data.errors.length > 0 ? `
â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
â”‚ ERRORS (Must Fix)                                              â”‚
â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
${data.errors.map((e, i) => `â”‚ ${i + 1}. ${e.substring(0, 60).padEnd(62)}â”‚`).join('\n')}
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
` : ''}

${data.warnings.length > 0 ? `
â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
â”‚ WARNINGS (Recommended)                                         â”‚
â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
${data.warnings.map((w, i) => `â”‚ ${i + 1}. ${w.substring(0, 60).padEnd(62)}â”‚`).join('\n')}
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
` : ''}

â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
                    END OF REPORT
â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
`;
}

export const advancedNLPService = new AdvancedNLPService();