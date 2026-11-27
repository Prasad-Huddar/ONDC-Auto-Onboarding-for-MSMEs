-- ============================================================================
-- ONDC Auto-OnBoarder for MSMEs — Canonical Supabase PostgreSQL Schema
-- Project: https://sbepdjqhtjbupgqajrud.supabase.co
-- Run cleanly in Supabase SQL Editor or via: node scripts/setup-supabase.mjs
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Users
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(255) PRIMARY KEY,
  clerk_user_id VARCHAR(255) UNIQUE,
  email VARCHAR(255),
  name VARCHAR(255),
  ondc_config JSONB,
  deployment_status JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Business Documents (PaddleOCR PP-OCRv5 extraction + validation)
CREATE TABLE IF NOT EXISTS documents (
  id VARCHAR(255) PRIMARY KEY,
  user_id VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  type VARCHAR(50) NOT NULL,
  file_path TEXT,
  file_size INTEGER,
  mime_type VARCHAR(100),
  status VARCHAR(20) DEFAULT 'processing',
  extracted_text TEXT,
  extracted_fields JSONB,
  confidence DECIMAL(5, 2),
  ocr_engine VARCHAR(50),
  business_info JSONB,
  validation_result JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Business Profiles (Auto-populated from OCR documents)
CREATE TABLE IF NOT EXISTS business_profiles (
  id VARCHAR(255) PRIMARY KEY,
  user_id VARCHAR(255) NOT NULL UNIQUE,
  business_name VARCHAR(255),
  owner_name VARCHAR(255),
  gstin VARCHAR(20),
  pan VARCHAR(15),
  udyam VARCHAR(50),
  fssai_license VARCHAR(20),
  shop_license VARCHAR(100),
  registered_address TEXT,
  bank_account_number VARCHAR(50),
  bank_ifsc VARCHAR(15),
  bank_name VARCHAR(100),
  email VARCHAR(255),
  phone VARCHAR(20),
  pincode VARCHAR(10),
  state VARCHAR(100),
  city VARCHAR(100),
  constitution VARCHAR(50),
  business_type VARCHAR(50),
  enterprise_type VARCHAR(50),
  industry VARCHAR(100),
  extraction_confidence DECIMAL(5, 2),
  verified BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Products (YOLOv11 + Color extraction + ONDC NIC-2004 taxonomy)
CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  category VARCHAR(100),
  subcategory VARCHAR(100),
  taxonomy_code VARCHAR(50),
  price DECIMAL(10, 2) NOT NULL,
  mrp DECIMAL(10, 2),
  currency VARCHAR(3) DEFAULT 'INR',
  sku VARCHAR(100),
  hsn VARCHAR(20),
  weight DECIMAL(10, 2),
  dimensions JSONB,
  images JSONB,
  tags JSONB,
  in_stock BOOLEAN DEFAULT true,
  stock_quantity INTEGER DEFAULT 0,
  rating DECIMAL(3, 2),
  ondc_compliant BOOLEAN DEFAULT false,
  fulfillment_type VARCHAR(50) DEFAULT 'Delivery',
  country_of_origin VARCHAR(50) DEFAULT 'INDIA',
  attributes JSONB,
  variants JSONB,
  metadata JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. Product Vision Analysis (YOLOv11 boxes + classification + palette)
CREATE TABLE IF NOT EXISTS product_analysis (
  id VARCHAR(255) PRIMARY KEY,
  user_id VARCHAR(255),
  detected_objects JSONB,
  primary_category VARCHAR(255),
  attributes JSONB,
  colors JSONB,
  confidence_score DECIMAL(5, 2),
  processing_method VARCHAR(50),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 6. Taxonomy Mappings
CREATE TABLE IF NOT EXISTS taxonomy_mappings (
  id VARCHAR(255) PRIMARY KEY,
  user_id VARCHAR(255) NOT NULL,
  product_id VARCHAR(255) NOT NULL,
  merchant_category VARCHAR(255),
  original_category VARCHAR(255),
  ondc_category_id VARCHAR(100),
  ondc_category_name VARCHAR(255),
  taxonomy_code VARCHAR(50),
  confidence DECIMAL(5, 2),
  mapping_reason TEXT,
  suggested_attributes JSONB,
  alternatives JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, product_id)
);

-- 7. Onboarding Progress
CREATE TABLE IF NOT EXISTS onboarding_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(255) NOT NULL,
  step VARCHAR(50) NOT NULL,
  status VARCHAR(20) DEFAULT 'pending',
  progress INTEGER DEFAULT 0,
  data JSONB,
  completed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, step)
);

-- 8. Compliance Checks & Detailed Reports
CREATE TABLE IF NOT EXISTS compliance_checks (
  id VARCHAR(255) PRIMARY KEY,
  user_id VARCHAR(255) NOT NULL,
  business_profile_id VARCHAR(255),
  status VARCHAR(50) DEFAULT 'pending',
  checks_performed JSONB,
  results JSONB,
  issues_found JSONB,
  recommendations JSONB,
  ondc_compliant BOOLEAN DEFAULT false,
  check_type VARCHAR(50) NOT NULL,
  overall_score INTEGER,
  overall_compliance_score DECIMAL(5, 2),
  sections JSONB,
  total_issues INTEGER DEFAULT 0,
  critical_issues INTEGER DEFAULT 0,
  details JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS compliance_reports (
  id VARCHAR(255) PRIMARY KEY,
  business_id VARCHAR(255),
  user_id VARCHAR(255) NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(50) NOT NULL DEFAULT 'pending',
  issues_count INTEGER DEFAULT 0,
  fixed_issues_count INTEGER DEFAULT 0,
  pending_issues_count INTEGER DEFAULT 0,
  report_data JSONB,
  generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS compliance_section_scores (
  id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  report_id VARCHAR(255) NOT NULL REFERENCES compliance_reports(id) ON DELETE CASCADE,
  section_id VARCHAR(255),
  section_name VARCHAR(255),
  score INTEGER DEFAULT 0,
  max_score INTEGER DEFAULT 100,
  issues_count INTEGER DEFAULT 0,
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS compliance_issues (
  id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  report_id VARCHAR(255) NOT NULL REFERENCES compliance_reports(id) ON DELETE CASCADE,
  section VARCHAR(255),
  item_name VARCHAR(255),
  issue_code VARCHAR(50),
  issue_title VARCHAR(255),
  issue_description TEXT,
  severity VARCHAR(20),
  status VARCHAR(20) DEFAULT 'pending',
  solution TEXT,
  auto_fixable BOOLEAN DEFAULT false,
  references_list JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 9. One-Click BPP Seller App Configurations
CREATE TABLE IF NOT EXISTS bpp_configurations (
  id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id VARCHAR(255) NOT NULL UNIQUE,
  bpp_id VARCHAR(255) NOT NULL,
  bpp_uri TEXT NOT NULL,
  domain VARCHAR(100) NOT NULL,
  callback_url TEXT,
  provider_name VARCHAR(255),
  provider_description TEXT,
  support_email VARCHAR(255),
  support_phone VARCHAR(20),
  supported_apis JSONB,
  supported_domains JSONB,
  config_json JSONB,
  catalog_json JSONB,
  status VARCHAR(50) DEFAULT 'draft',
  compliance_score INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 10. ONDC Applications
CREATE TABLE IF NOT EXISTS ondc_applications (
  id VARCHAR(255) PRIMARY KEY,
  user_id VARCHAR(255) NOT NULL,
  bpp_id VARCHAR(255) NOT NULL,
  bpp_uri TEXT NOT NULL,
  domain VARCHAR(100) NOT NULL,
  application_data JSONB,
  status VARCHAR(50) DEFAULT 'pending',
  compliance_score INTEGER DEFAULT 0,
  product_count INTEGER DEFAULT 0,
  catalog_updated_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 11. Orders & Beckn Protocol Logs
CREATE TABLE IF NOT EXISTS orders (
  id VARCHAR(255) PRIMARY KEY,
  user_id VARCHAR(255) NOT NULL,
  order_id VARCHAR(255) NOT NULL,
  provider_id VARCHAR(255),
  provider_name VARCHAR(255),
  items JSONB,
  billing JSONB,
  fulfillment JSONB,
  quote JSONB,
  payment JSONB,
  state VARCHAR(50) DEFAULT 'Created',
  total_amount DECIMAL(12, 2),
  transaction_id VARCHAR(255),
  buyer_id VARCHAR(255),
  buyer_name VARCHAR(255),
  delivery_address JSONB,
  tracking_url TEXT,
  cancellation_reason TEXT,
  cancelled_by VARCHAR(50),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS api_tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(255) NOT NULL,
  endpoint VARCHAR(255) NOT NULL,
  method VARCHAR(10) NOT NULL,
  status VARCHAR(20),
  response_time INTEGER,
  status_code INTEGER,
  request_payload JSONB,
  response_payload JSONB,
  error_message TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS api_logs (
  id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id VARCHAR(255) NOT NULL,
  endpoint VARCHAR(255) NOT NULL,
  request_payload JSONB,
  response_payload JSONB,
  status VARCHAR(50) DEFAULT 'success',
  response_time INTEGER,
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS callback_logs (
  id VARCHAR(255) PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id VARCHAR(255) NOT NULL,
  action VARCHAR(50) NOT NULL,
  payload JSONB,
  transaction_id VARCHAR(255),
  message_id VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_settings (
  user_id VARCHAR(255) PRIMARY KEY,
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Schema Compatibility Migrations
ALTER TABLE business_profiles ADD COLUMN IF NOT EXISTS enterprise_type VARCHAR(50);
ALTER TABLE products ADD COLUMN IF NOT EXISTS fulfillment_type VARCHAR(50) DEFAULT 'Delivery';
ALTER TABLE products ADD COLUMN IF NOT EXISTS country_of_origin VARCHAR(50) DEFAULT 'INDIA';
ALTER TABLE products ADD COLUMN IF NOT EXISTS attributes JSONB;
ALTER TABLE taxonomy_mappings ADD COLUMN IF NOT EXISTS original_category VARCHAR(255);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_documents_user_id ON documents(user_id);
CREATE INDEX IF NOT EXISTS idx_products_user_id ON products(user_id);
CREATE INDEX IF NOT EXISTS idx_onboarding_user_id ON onboarding_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_compliance_user_id ON compliance_checks(user_id);
CREATE INDEX IF NOT EXISTS idx_api_tests_user_id ON api_tests(user_id);
CREATE INDEX IF NOT EXISTS idx_api_logs_user_id ON api_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_callback_logs_user_id ON callback_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_users_clerk_id ON users(clerk_user_id);
CREATE INDEX IF NOT EXISTS idx_business_profiles_user_id ON business_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_bpp_configurations_user_id ON bpp_configurations(user_id);
CREATE INDEX IF NOT EXISTS idx_bpp_configurations_bpp_id ON bpp_configurations(bpp_id);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_order_id ON orders(order_id);
CREATE INDEX IF NOT EXISTS idx_compliance_reports_user_id ON compliance_reports(user_id);
CREATE INDEX IF NOT EXISTS idx_compliance_section_scores_report_id ON compliance_section_scores(report_id);
CREATE INDEX IF NOT EXISTS idx_compliance_issues_report_id ON compliance_issues(report_id);
