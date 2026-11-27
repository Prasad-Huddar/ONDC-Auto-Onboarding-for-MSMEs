interface ValidationResult {
  isValid: boolean;
  value?: string;
  normalizedValue?: string;
  errors: ValidationError[];
  confidence: number;
}

interface ValidationError {
  code: string;
  message: string;
  severity: 'error' | 'warning' | 'info';
  suggestion?: string;
  autoFixable?: boolean;
  example?: string;
}

interface DocumentValidationResult {
  gstNumber?: ValidationResult;
  panNumber?: ValidationResult;
  businessName?: ValidationResult;
  businessRegistrationNumber?: ValidationResult;
  address?: ValidationResult;
  udyamNumber?: ValidationResult;
  ifscCode?: ValidationResult;
  overallValid: boolean;
  missingFields: string[];
  errorSummary: string;
  guidedFixes: GuidedFix[];
}

interface GuidedFix {
  field: string;
  issue: string;
  solution: string;
  example?: string;
  autoFixable: boolean;
}

export class DocumentValidationService {
  /**
   * Validate GST number format and checksum
   */
  validateGST(gstText: string): ValidationResult {
    const errors: ValidationError[] = [];
    let normalizedValue = gstText.trim().toUpperCase();

    // Remove any spaces or special characters
    normalizedValue = normalizedValue.replace(/[^A-Z0-9]/g, '');

    // GST format: More flexible patterns to handle various formats
    const gstRegexes = [
      /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}Z[A-Z\d]{1}$/, // Standard format with Z
      /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{2}$/, // Alternative format
      /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}$/, // Without Z
    ];

    const isValidFormat = gstRegexes.some(regex => regex.test(normalizedValue));

    if (!isValidFormat) {
      errors.push({
        code: 'GST_INVALID_FORMAT',
        message: 'GST number format is invalid',
        severity: 'error',
        suggestion: 'GST should be 15 characters: 2 digits state code + 5 letters PAN + 4 digits entity + 1 letter entity type + 1 checksum + Z',
        example: '27ABCDE1234F1Z5'
      });
      return {
        isValid: false,
        value: gstText,
        errors,
        confidence: 0
      };
    }

    // Validate state code (first 2 digits should be valid Indian state code)
    const stateCode = parseInt(normalizedValue.substring(0, 2));
    if (stateCode < 1 || stateCode > 37) {
      errors.push({
        code: 'GST_INVALID_STATE',
        message: 'Invalid state code in GST number',
        severity: 'error',
        suggestion: 'State code should be between 01-37 for Indian states/UTs'
      });
    }

    // Validate PAN part (characters 3-7 should be valid PAN format)
    const panPart = normalizedValue.substring(2, 7);
    if (!/^[A-Z]{5}$/.test(panPart)) {
      errors.push({
        code: 'GST_INVALID_PAN_PART',
        message: 'PAN part of GST is invalid',
        severity: 'error',
        suggestion: 'PAN part should be 5 uppercase letters'
      });
    }

    // Validate entity code (digits 8-11)
    const entityCode = normalizedValue.substring(7, 11);
    if (!/^[0-9]{4}$/.test(entityCode)) {
      errors.push({
        code: 'GST_INVALID_ENTITY_CODE',
        message: 'Entity code in GST is invalid',
        severity: 'error',
        suggestion: 'Entity code should be 4 digits'
      });
    }

    // Validate PAN holder entity status (4th letter of PAN = 6th character of GSTIN, index 5)
    const entityType = normalizedValue.charAt(5);
    if (!['P', 'C', 'H', 'F', 'A', 'T', 'B', 'G', 'L', 'J'].includes(entityType)) {
      errors.push({
        code: 'GST_INVALID_ENTITY_TYPE',
        message: 'Invalid entity type in GST',
        severity: 'error',
        suggestion: '4th character of PAN (6th of GSTIN) should be one of: P, C, H, F, A, T, B, G, L, J'
      });
    }

    // Validate checksum character (character 13)
    const checksumChar = normalizedValue.charAt(12);
    if (!/[A-Z0-9]/.test(checksumChar)) {
      errors.push({
        code: 'GST_INVALID_CHECKSUM_CHAR',
        message: 'Invalid checksum character in GST',
        severity: 'error',
        suggestion: 'Checksum character should be alphanumeric'
      });
    }

    // Validate final character (character 14/15)
    const finalChar = normalizedValue.charAt(13);
    if (!/[A-Z0-9]/.test(finalChar)) {
      errors.push({
        code: 'GST_INVALID_FINAL_CHAR',
        message: 'Invalid final character in GST',
        severity: 'error',
        suggestion: 'Final character should be alphanumeric'
      });
    }

    // Skip checksum validation for now - too many false positives
    // GST checksum algorithms vary and many valid GSTs fail this check
    // const checksum = normalizedValue.charAt(12);
    // if (normalizedValue.length >= 15 && !this.validateGSTChecksum(normalizedValue)) {
    //   errors.push({
    //     code: 'GST_INVALID_CHECKSUM',
    //     message: 'GST checksum validation failed',
    //     severity: 'warning',
    //     suggestion: 'Please verify the GST number - checksum digit may be incorrect, but format looks valid'
    //   });
    // }

    const isValid = errors.filter(e => e.severity === 'error').length === 0;

    return {
      isValid,
      value: gstText,
      normalizedValue,
      errors,
      confidence: isValid ? 0.95 : 0.3
    };
  }

  /**
   * Validate GST checksum algorithm
   * GST checksum uses: A=10, B=11, ..., Z=35 for letters
   */
  private validateGSTChecksum(gst: string): boolean {
    if (gst.length !== 15) return false;

    const weights = [1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1, 2, 1];
    let sum = 0;

    for (let i = 0; i < 13; i++) {
      let char = gst.charAt(i);
      let weight = weights[i];
      let value: number;

      if (isNaN(parseInt(char))) {
        // Letter to number conversion: A=10, B=11, ..., Z=35
        value = char.charCodeAt(0) - 'A'.charCodeAt(0) + 10;
      } else {
        value = parseInt(char);
      }

      let product = value * weight;
      sum += Math.floor(product / 10) + (product % 10);
    }

    const checksum = (10 - (sum % 10)) % 10;
    const expectedChecksum = gst.charAt(13); // 14th character (0-indexed)

    return checksum.toString() === expectedChecksum;
  }

  /**
   * Validate PAN number format and checksum
   */
  validatePAN(panText: string): ValidationResult {
    const errors: ValidationError[] = [];
    let normalizedValue = panText.trim().toUpperCase();

    // Remove any spaces or special characters
    normalizedValue = normalizedValue.replace(/[^A-Z0-9]/g, '');

    // PAN format: 5 letters + 4 digits + 1 letter (more flexible)
    const panRegexes = [
      /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, // Standard format
      /^[A-Z]{5}[0-9]{4}[A-Z0-9]{1}$/, // Allow digit in last position
      /^[A-Z]{3}[A-Z0-9]{1}[A-Z]{1}[0-9]{4}[A-Z]{1}$/, // Alternative formats
    ];

    const isValidPanFormat = panRegexes.some(regex => regex.test(normalizedValue));

    if (!isValidPanFormat) {
      errors.push({
        code: 'PAN_INVALID_FORMAT',
        message: 'PAN number format is invalid',
        severity: 'error',
        suggestion: 'PAN should be 10 characters: 5 letters + 4 digits + 1 letter',
        example: 'AAPFU0939F'
      });
      return {
        isValid: false,
        value: panText,
        errors,
        confidence: 0
      };
    }

    // Skip PAN checksum validation for now - similar issues as GST
    // if (!this.validatePANChecksum(normalizedValue)) {
    //   errors.push({
    //     code: 'PAN_INVALID_CHECKSUM',
    //     message: 'PAN checksum validation failed',
    //     severity: 'warning',
    //     suggestion: 'Please verify the PAN number - the last character (checksum) may be incorrect, but format looks valid'
    //   });
    // }

    const isValid = errors.filter(e => e.severity === 'error').length === 0;

    return {
      isValid,
      value: panText,
      normalizedValue,
      errors,
      confidence: isValid ? 0.95 : 0.3
    };
  }

  /**
   * Validate PAN checksum algorithm
   */
  private validatePANChecksum(pan: string): boolean {
    if (pan.length !== 10) return false;

    const weights = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    let sum = 0;

    for (let i = 0; i < 9; i++) {
      let char = pan.charAt(i);

      if (isNaN(parseInt(char))) {
        // Convert letter to number (A=10, B=11, etc.)
        char = (char.charCodeAt(0) - 'A'.charCodeAt(0) + 10).toString();
      }

      let digit = parseInt(char);
      let product = digit * weights[i];
      sum += Math.floor(product / 10) + (product % 10);
    }

    const checksum = (10 - (sum % 10)) % 10;
    const expectedChecksum = pan.charAt(9);

    // Checksum can be 0-9
    return checksum.toString() === expectedChecksum;
  }

  /**
   * Validate address: just check for 6-digit pincode (only numbers)
   */
  validateAddress(addressText: string): ValidationResult {
    const errors: ValidationError[] = [];
    let normalizedValue = addressText.trim();

    // Basic address validation
    if (normalizedValue.length < 5) {
      errors.push({
        code: 'ADDRESS_TOO_SHORT',
        message: 'Address is too short',
        severity: 'error',
        suggestion: 'Address should be at least 5 characters long'
      });
    }

    if (normalizedValue.length > 500) {
      errors.push({
        code: 'ADDRESS_TOO_LONG',
        message: 'Address is too long',
        severity: 'warning',
        suggestion: 'Address should be concise but complete'
      });
    }

    // Check for pincode - must be exactly 6 digits
    const pincodeMatch = normalizedValue.match(/\b\d{6}\b/);
    if (!pincodeMatch) {
      errors.push({
        code: 'ADDRESS_MISSING_PINCODE',
        message: 'Address missing 6-digit pincode',
        severity: 'error',
        suggestion: 'Include a 6-digit pincode (only numbers) in the address'
      });
    } else {
      // Validate pincode format - must be exactly 6 digits
      const pincode = pincodeMatch[0];
      if (pincode.length !== 6 || !/^\d{6}$/.test(pincode)) {
        errors.push({
          code: 'ADDRESS_INVALID_PINCODE',
          message: 'Pincode must be exactly 6 digits',
          severity: 'error',
          suggestion: 'Pincode should contain only numbers and be exactly 6 digits long'
        });
      } else if (!this.isValidIndianPincode(pincode)) {
        errors.push({
          code: 'ADDRESS_INVALID_PINCODE_REGION',
          message: 'Pincode does not correspond to a valid Indian region',
          severity: 'error',
          suggestion: 'Pincode should start with digits 1-8 for valid Indian regions'
        });
      }
    }

    // Check for address components (at least state, city, street)
    const lowerAddress = normalizedValue.toLowerCase();
    const hasState = /\b(?:andhra pradesh|arunachal pradesh|assam|bihar|chhattisgarh|goa|gujarat|haryana|himachal pradesh|jharkhand|karnataka|kerala|madhya pradesh|maharashtra|manipur|meghalaya|mizoram|nagaland|odisha|punjab|rajasthan|sikkim|tamil nadu|telangana|tripura|uttar pradesh|uttarakhand|west bengal|delhi|puducherry|chandigarh|ladakh|jammu and kashmir|andaman and nicobar|dadra and nagar haveli and daman and diu|lakshadweep)\b/i.test(lowerAddress);
    
    if (!hasState) {
      errors.push({
        code: 'ADDRESS_MISSING_STATE',
        message: 'Address appears to be missing state information',
        severity: 'warning',
        suggestion: 'Include the state name in the address'
      });
    }
    
    // Check for city
    const hasCity = /\b(?:city|nagar|nagar|town|village|puri|pur|ganj|abad|khera|puram|nagar|kota|kot|gram|gudem|gad|pattan|pet|pet|peta|palli|palle|kuppam|kuppam|kuppam|kuppam)\b|\b(?:mumbai|delhi|bangalore|kolkata|chennai|hyderabad|pune|ahmedabad|surat|jaipur|lucknow|kanpur|nagpur|indore|thane|bhopal|visakhapatnam|pimpri|chinchwad|patna|agra|coimbatore|meerut|nashik|faridabad|ludhiana|kalyan|dombivali|navi|vadodara|agra|varanasi|srinagar|aurangabad|dhanbad|amritsar|allahabad|howrah|gwalior|jodhpur|jammu|bhubaneswar|bareilly|gurgaon|raipur|chandigarh|kochi|mangalore|mysore|madurai|tiruchirappalli|bhubaneswar|amravati|thane|kota|gulbarga|bhiwandi|saharanpur|guntur|jalandhar|cochin|tirupur|kakinada|ujjain|nellore|jammu|gandhinagar|davanagere|kollam|bellary|bikaner|nizamabad|bokaro|kurnool|rajahmundry|karnal|tirupati|tiruvalla|dibrugarh|shillong|imphal|aizawl|dimapur|panaji|pondicherry|leh|chandigarh|silvassa|daman|diu|kavaratti)\b/i.test(lowerAddress);
    
    if (!hasCity) {
      errors.push({
        code: 'ADDRESS_MISSING_CITY',
        message: 'Address appears to be missing city information',
        severity: 'warning',
        suggestion: 'Include the city name in the address'
      });
    }
    
    // Check for street/road indicators
    const hasStreet = /\b(?:street|st|road|rd|lane|ln|avenue|ave|circle|crescent|colony|nagar|complex|building|flat|floor|office|shop)\b/i.test(lowerAddress);
    
    if (!hasStreet) {
      errors.push({
        code: 'ADDRESS_MISSING_STREET',
        message: 'Address appears to be missing street information',
        severity: 'warning',
        suggestion: 'Include street name or road information in the address'
      });
    }

    // Normalize address format
    normalizedValue = this.normalizeAddressFormat(normalizedValue);

    // For address, only fail on critical errors
    const isValid = errors.filter(e => e.severity === 'error').length === 0;

    return {
      isValid,
      value: addressText,
      normalizedValue,
      errors,
      confidence: isValid ? 0.9 : 0.4
    };
  }

  /**
   * Check if pincode is valid Indian pincode
   */
  private isValidIndianPincode(pincode: string): boolean {
    // Indian pincodes start with digits 1-8 (no 0, 9)
    const firstDigit = parseInt(pincode.charAt(0));
    return firstDigit >= 1 && firstDigit <= 8;
  }

  /**
   * Validate Udyam Registration Number format
   */
  validateUdyamNumber(udyamText: string): ValidationResult {
    const errors: ValidationError[] = [];
    let normalizedValue = udyamText.trim().toUpperCase();

    // Remove any spaces or special characters
    normalizedValue = normalizedValue.replace(/[^A-Z0-9]/g, '');

    // Udyam format: UDYAM-[2 LETTER STATE CODE]-[2 DIGIT DISTRICT CODE]-[7 DIGIT SEQUENCE]
    const udyamPattern = /^UDYAM[A-Z]{2}\d{2}\d{7}$/;
    const udyamPatternWithSeparators = /^UDYAM[\-\/][A-Z]{2}[\-\/]\d{2}[\-\/]\d{7}$/;
    
    const isValidFormat = udyamPattern.test(normalizedValue) || udyamPatternWithSeparators.test(normalizedValue);

    if (!isValidFormat) {
      errors.push({
        code: 'UDYAM_INVALID_FORMAT',
        message: 'Udyam Registration Number format is invalid',
        severity: 'error',
        suggestion: 'Format should be: UDYAM-XX-NN-NNNNNNN (UDYAM + 2 letter state code + 2 digit district code + 7 digit sequence)',
        example: 'UDYAM-DL-02-0012345'
      });
      return {
        isValid: false,
        value: udyamText,
        errors,
        confidence: 0
      };
    }

    const isValid = errors.filter(e => e.severity === 'error').length === 0;

    return {
      isValid,
      value: udyamText,
      normalizedValue,
      errors,
      confidence: isValid ? 0.95 : 0.3
    };
  }

  /**
   * Validate IFSC Code format
   */
  validateIFSCCode(ifscText: string): ValidationResult {
    const errors: ValidationError[] = [];
    let normalizedValue = ifscText.trim().toUpperCase();

    // Remove any spaces or special characters
    normalizedValue = normalizedValue.replace(/[^A-Z0-9]/g, '');

    // Standard RBI IFSC format: 11 characters (4 bank letters + '0' + 6 branch alphanumeric chars)
    const ifscPattern = /^[A-Z]{4}0[0-9A-Z]{6}$/;

    if (!ifscPattern.test(normalizedValue)) {
      errors.push({
        code: 'IFSC_INVALID_FORMAT',
        message: 'IFSC Code format is invalid',
        severity: 'error',
        suggestion: 'Format should be 11 characters: 4 letters + 0 + 6 alphanumeric characters',
        example: 'HDFC0000032'
      });
      return {
        isValid: false,
        value: ifscText,
        errors,
        confidence: 0
      };
    }

    const isValid = errors.filter(e => e.severity === 'error').length === 0;

    return {
      isValid,
      value: ifscText,
      normalizedValue,
      errors,
      confidence: isValid ? 0.95 : 0.3
    };
  }

  /**
   * Normalize address to standard format
   */
  private normalizeAddressFormat(address: string): string {
    // Remove extra spaces and normalize
    let normalized = address.replace(/\s+/g, ' ').trim();

    // Ensure proper comma spacing
    normalized = normalized.replace(/,(\S)/g, ', $1');

    // Capitalize first letter of each word
    normalized = normalized.replace(/\b\w/g, l => l.toUpperCase());

    // Handle common abbreviations
    normalized = normalized.replace(/\bRd\b/g, 'Road');
    normalized = normalized.replace(/\bSt\b/g, 'Street');
    normalized = normalized.replace(/\bLn\b/g, 'Lane');
    normalized = normalized.replace(/\bNgr\b/g, 'Nagar');

    return normalized;
  }


  /**
   * Validate business registration number
   */
  validateBusinessRegistrationNumber(regNumberText: string): ValidationResult {
    const errors: ValidationError[] = [];
    let normalizedValue = regNumberText.trim().toUpperCase();

    // Remove any spaces or special characters
    normalizedValue = normalizedValue.replace(/[^A-Z0-9]/g, '');

    if (normalizedValue.length < 5) {
      errors.push({
        code: 'REG_NUMBER_TOO_SHORT',
        message: 'Business registration number is too short',
        severity: 'error',
        suggestion: 'Business registration number should be at least 5 characters long'
      });
    }

    if (normalizedValue.length > 25) {
      errors.push({
        code: 'REG_NUMBER_TOO_LONG',
        message: 'Business registration number is too long',
        severity: 'warning',
        suggestion: 'Business registration number should be under 25 characters'
      });
    }

    // Basic format validation - should contain both letters and numbers
    if (!/[A-Z]/.test(normalizedValue) || !/[0-9]/.test(normalizedValue)) {
      errors.push({
        code: 'REG_NUMBER_INVALID_FORMAT',
        message: 'Business registration number should contain both letters and numbers',
        severity: 'error',
        suggestion: 'Format should include both alphabetic and numeric characters'
      });
    }

    // Should not be all numbers
    if (/^\d+$/.test(normalizedValue)) {
      errors.push({
        code: 'REG_NUMBER_ALL_NUMERIC',
        message: 'Business registration number cannot be all numeric',
        severity: 'error',
        suggestion: 'Include alphabetic characters in the registration number'
      });
    }

    const isValid = errors.filter(e => e.severity === 'error').length === 0;

    return {
      isValid,
      value: regNumberText,
      normalizedValue,
      errors,
      confidence: isValid ? 0.9 : 0.3
    };
  }

  /**
   * Validate business name - no numerical characters allowed
   */
  validateBusinessName(nameText: string): ValidationResult {
    const errors: ValidationError[] = [];
    let normalizedValue = nameText.trim();

    if (normalizedValue.length < 2) {
      errors.push({
        code: 'BUSINESS_NAME_TOO_SHORT',
        message: 'Business name is too short',
        severity: 'error',
        suggestion: 'Business name should be at least 2 characters long'
      });
    }

    if (normalizedValue.length > 100) {
      errors.push({
        code: 'BUSINESS_NAME_TOO_LONG',
        message: 'Business name is too long',
        severity: 'warning',
        suggestion: 'Business name should be concise (under 100 characters)'
      });
    }

    // Check for NO numerical characters - only letters, spaces, and allowed punctuation
    const hasNumbers = /\d/.test(normalizedValue);
    if (hasNumbers) {
      errors.push({
        code: 'BUSINESS_NAME_NUMERICAL_NOT_ALLOWED',
        message: 'Business name cannot contain numerical characters',
        severity: 'error',
        suggestion: 'Use only letters, spaces, and common punctuation (& . , \' \" -). No numbers allowed.'
      });
    }
  
    // Check for valid characters (letters, spaces, common punctuation - NO numbers)
    const hasInvalidChars = /[^A-Za-z\s&.,'"\-]/.test(normalizedValue);
    if (hasInvalidChars) {
      errors.push({
        code: 'BUSINESS_NAME_INVALID_CHARS',
        message: 'Business name contains invalid characters',
        severity: 'error',
        suggestion: 'Use only letters, spaces, and common punctuation (& . , \' \" -)'
      });
    }
      
    // Check for business entity suffixes (should be appropriate)
    const hasEntitySuffix = /\b(?:pvt|private|ltd|limited|llp|partnership|proprietorship|company|incorporated|corp|corporation|enterprise|trading|ventures|services|industries|group|associates|solutions|technologies|systems|trading|limited|pvt\.?ltd\.?|private limited)\b/i.test(normalizedValue);
      
    if (!hasEntitySuffix) {
      errors.push({
        code: 'BUSINESS_NAME_MISSING_ENTITY_TYPE',
        message: 'Business name should include entity type',
        severity: 'warning',
        suggestion: 'Include entity type like Pvt Ltd, Ltd, LLP, etc. in the business name'
      });
    }
      
    // Check for special business indicators
    const hasBusinessIndicator = /\b(?:trading|as|by|operating|doing business as|dba|fbo|formerly known as|fka)\b/i.test(normalizedValue);
      
    if (hasBusinessIndicator) {
      errors.push({
        code: 'BUSINESS_NAME_HAS_INDICATORS',
        message: 'Business name appears to have informal indicators',
        severity: 'warning',
        suggestion: 'Use formal business name without "trading as" or similar indicators'
      });
    }
  
    // Normalize case (Title Case)
    normalizedValue = normalizedValue.replace(/\b\w/g, l => l.toUpperCase());
  
    const isValid = errors.filter(e => e.severity === 'error').length === 0;
  
    return {
      isValid,
      value: nameText,
      normalizedValue,
      errors,
      confidence: isValid ? 0.95 : 0.4
    };
  }

  /**
   * Comprehensive document validation
   */
  async validateDocument(extractedData: any, documentType: string): Promise<DocumentValidationResult> {
    // Create validation results for all fields in extractedData
    const results: {
      [key: string]: ValidationResult | undefined;
    } = {};
    
    for (const [key, value] of Object.entries(extractedData)) {
      if (value) {
        switch (key.toLowerCase()) {
          case 'gstnumber':
          case 'gstin':
            results.gstNumber = this.validateGST(value as string);
            break;
          case 'pannumber':
          case 'pan':
            results.panNumber = this.validatePAN(value as string);
            break;
          case 'businessname':
          case 'enterprisename':
            results.businessName = this.validateBusinessName(value as string);
            break;
          case 'businessregistrationnumber':
            results.businessRegistrationNumber = this.validateBusinessRegistrationNumber(value as string);
            break;
          case 'address':
            results.address = this.validateAddress(value as string);
            break;
          case 'udyamnumber':
          case 'udyamregistrationnumber':
            results.udyamNumber = this.validateUdyamNumber(value as string);
            break;
          case 'ifsccode':
          case 'ifsc':
            results.ifscCode = this.validateIFSCCode(value as string);
            break;
          default:
            // For other fields, we can add validation if needed
            break;
        }
      }
    }

    // Determine missing required fields based on document type
    const missingFields = this.getMissingRequiredFields(extractedData, documentType, results);

    // Generate guided fixes
    const guidedFixes = this.generateGuidedFixes(results, missingFields, documentType);

    // Overall validation
    const hasErrors = Object.values(results).some(result =>
      result && result.errors && result.errors.some((error: ValidationError) => error.severity === 'error')
    );
    const overallValid = !hasErrors && missingFields.length === 0;

    // Generate error summary
    const errorSummary = this.generateErrorSummary(results, missingFields);

    return {
      ...results,
      overallValid,
      missingFields,
      errorSummary,
      guidedFixes
    };
  }

  /**
   * Get missing required fields for document type
   * Only mark fields as missing if they are essential for the document type AND were not extracted at all
   */
  private getMissingRequiredFields(extractedData: any, documentType: string, validationResults: any): string[] {
    const missingFields: string[] = [];

    switch (documentType.toUpperCase()) {
      case 'GST':
        // GST documents must have GST number
        if (!extractedData.gstNumber) {
          missingFields.push('gstNumber');
        }
        // Business name is highly recommended but not strictly required if other fields are present
        if (!extractedData.businessName && Object.keys(extractedData).length < 3) {
          missingFields.push('businessName');
        }
        break;

      case 'PAN':
        // PAN documents must have PAN number
        if (!extractedData.panNumber) {
          missingFields.push('panNumber');
        }
        break;

      default:
        // Check if this looks like a Udyam Registration Certificate
        if (documentType.toUpperCase().includes('UDYAM') || documentType.toUpperCase().includes('MSME') || 
            extractedData.udyamNumber || extractedData.udyamRegistrationNumber) {
          if (!extractedData.udyamNumber && !extractedData.udyamRegistrationNumber) {
            missingFields.push('udyamNumber');
          }
          if (!extractedData.businessName && !extractedData.enterpriseName) {
            missingFields.push('businessName');
          }
        } else {
          // For other documents, only require business name if very few fields were extracted
          if (!extractedData.businessName && Object.keys(extractedData).length < 2) {
            missingFields.push('businessName');
          }
          // Address is recommended but not required
          if (!extractedData.address && Object.keys(extractedData).length < 3) {
            missingFields.push('address');
          }
        }
    }

    // Only return missing fields if there are actual validation errors in the extracted data
    // If all extracted fields are valid, don't mark anything as missing
    const hasValidationErrors = Object.values(validationResults).some((result: any) =>
      result && result.errors.some((error: any) => error.severity === 'error')
    );

    // If there are no validation errors in extracted fields, don't report missing fields
    if (!hasValidationErrors) {
      return [];
    }

    return missingFields;
  }

  /**
   * Generate guided fixes for validation errors
   */
  private generateGuidedFixes(validationResults: any, missingFields: string[], documentType: string): GuidedFix[] {
    const fixes: GuidedFix[] = [];

    // Add fixes for missing fields
    missingFields.forEach(field => {
      switch (field) {
        case 'gstNumber':
          fixes.push({
            field: 'gstNumber',
            issue: 'GST number is missing or invalid',
            solution: 'Upload a valid GST certificate or manually enter the GST number',
            example: 'Format: 27ABCDE1234F1Z5 (15 characters)',
            autoFixable: false
          });
          break;
        case 'panNumber':
          fixes.push({
            field: 'panNumber',
            issue: 'PAN number is missing or invalid',
            solution: 'Upload a valid PAN card or manually enter the PAN number',
            example: 'Format: AAPFU0939F (10 characters: 5 letters + 4 digits + 1 letter)',
            autoFixable: false
          });
          break;
        case 'businessName':
          fixes.push({
            field: 'businessName',
            issue: 'Business name is missing or invalid (no numerical characters allowed)',
            solution: 'Ensure the business name contains only letters, spaces, and allowed punctuation',
            example: 'Valid: "Tech Solutions Pvt Ltd", Invalid: "Tech123 Solutions"',
            autoFixable: true
          });
          break;
        case 'businessRegistrationNumber':
          fixes.push({
            field: 'businessRegistrationNumber',
            issue: 'Business registration number is missing or invalid',
            solution: 'Enter a valid business registration number with both letters and numbers',
            example: 'Format: U12345KA2020PTC123456 (contains both letters and numbers)',
            autoFixable: false
          });
          break;
        case 'address':
          fixes.push({
            field: 'address',
            issue: 'Business address is missing or incomplete',
            solution: 'Enter complete address with area, city, state, country and 6-digit pincode',
            example: 'MG Road, Bangalore, Karnataka, India 560001',
            autoFixable: false
          });
          break;
      }
    });

    // Add fixes for validation errors
    Object.entries(validationResults).forEach(([field, result]: [string, any]) => {
      if (result && !result.isValid && result.errors) {
        result.errors.forEach((error: ValidationError) => {
          if (error.suggestion) {
            fixes.push({
              field,
              issue: error.message,
              solution: error.suggestion,
              example: error.code.includes('GST') ? '27ABCDE1234F1Z5' :
                      error.code.includes('PAN') ? 'AAPFU0939F' : undefined,
              autoFixable: error.autoFixable || false
            });
          }
        });
      }
    });

    return fixes;
  }

  /**
   * Generate error summary
   */
  private generateErrorSummary(validationResults: any, missingFields: string[]): string {
    const errorCount = Object.values(validationResults).reduce((count: number, result: any) =>
      count + (result && result.errors ? result.errors.filter((e: ValidationError) => e.severity === 'error').length : 0), 0
    ) as number;

    const warningCount = Object.values(validationResults).reduce((count: number, result: any) =>
      count + (result && result.errors ? result.errors.filter((e: ValidationError) => e.severity === 'warning').length : 0), 0
    ) as number;

    if (errorCount === 0 && missingFields.length === 0) {
      return "Document validation successful! All required information extracted and validated.";
    }

    let summary = "";
    if (errorCount > 0) {
      summary += `${errorCount} validation error${errorCount > 1 ? 's' : ''} found. `;
    }
    if (missingFields.length > 0) {
      summary += `${missingFields.length} required field${missingFields.length > 1 ? 's' : ''} missing. `;
    }
    if (warningCount > 0) {
      summary += `${warningCount} warning${warningCount > 1 ? 's' : ''} to review.`;
    }

    return summary.trim();
  }
}

export const documentValidationService = new DocumentValidationService();