-- ONDC Auto-OnBoarder - Enhanced Database Schema
-- This script adds AI analysis fields and improves relationships

-- ============================================
-- ENHANCE PRODUCTS TABLE
-- ============================================
ALTER TABLE products ADD COLUMN IF NOT EXISTS cv_analysis JSONB;
ALTER TABLE products ADD COLUMN IF NOT EXISTS nlp_analysis JSONB;
ALTER TABLE products ADD COLUMN IF NOT EXISTS source_image_path TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS yolo_detections JSONB;
ALTER TABLE products ADD COLUMN IF NOT EXISTS efficientnet_classification JSONB;
ALTER TABLE products ADD COLUMN IF NOT EXISTS huggingface_description TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS ai_confidence DECIMAL(5,2);
ALTER TABLE products ADD COLUMN IF NOT EXISTS processing_status VARCHAR(50) DEFAULT 'pending';
ALTER TABLE products ADD COLUMN IF NOT EXISTS error_message TEXT;

-- ============================================
-- CREATE PRODUCT IMAGES TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID REFERENCES products(id) ON DELETE CASCADE,
  image_path TEXT NOT NULL,
  image_url TEXT,
  is_primary BOOLEAN DEFAULT false,
  cv_features JSONB,
  detected_objects JSONB,
  image_quality_score DECIMAL(5,2),
  width INTEGER,
  height INTEGER,
  file_size INTEGER,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_product_images_product_id ON product_images(product_id);
CREATE INDEX IF NOT EXISTS idx_product_images_primary ON product_images(product_id, is_primary);

-- ============================================
-- CREATE PRODUCT VARIANTS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID REFERENCES products(id) ON DELETE CASCADE,
  variant_name VARCHAR(255) NOT NULL,
  sku VARCHAR(100),
  attributes JSONB,
  price DECIMAL(10,2),
  mrp DECIMAL(10,2),
  stock_quantity INTEGER DEFAULT 0,
  images JSONB,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_product_variants_product_id ON product_variants(product_id);
CREATE INDEX IF NOT EXISTS idx_product_variants_sku ON product_variants(sku);

-- ============================================
-- ENHANCE TAXONOMY MAPPINGS TABLE
-- ============================================
ALTER TABLE taxonomy_mappings ADD COLUMN IF NOT EXISTS cv_confidence DECIMAL(5,2);
ALTER TABLE taxonomy_mappings ADD COLUMN IF NOT EXISTS nlp_confidence DECIMAL(5,2);
ALTER TABLE taxonomy_mappings ADD COLUMN IF NOT EXISTS combined_confidence DECIMAL(5,2);
ALTER TABLE taxonomy_mappings ADD COLUMN IF NOT EXISTS auto_mapped BOOLEAN DEFAULT true;
ALTER TABLE taxonomy_mappings ADD COLUMN IF NOT EXISTS user_verified BOOLEAN DEFAULT false;
ALTER TABLE taxonomy_mappings ADD COLUMN IF NOT EXISTS mapping_source VARCHAR(50);
ALTER TABLE taxonomy_mappings ADD COLUMN IF NOT EXISTS ai_reasoning TEXT;

-- ============================================
-- ENHANCE COMPLIANCE CHECKS TABLE
-- ============================================
ALTER TABLE compliance_checks ADD COLUMN IF NOT EXISTS auto_fixes_applied JSONB;
ALTER TABLE compliance_checks ADD COLUMN IF NOT EXISTS manual_fixes_required JSONB;
ALTER TABLE compliance_checks ADD COLUMN IF NOT EXISTS compliance_version VARCHAR(20) DEFAULT 'v1.2.0';
ALTER TABLE compliance_checks ADD COLUMN IF NOT EXISTS validation_engine VARCHAR(50) DEFAULT 'ondc-validator';
ALTER TABLE compliance_checks ADD COLUMN IF NOT EXISTS passed BOOLEAN DEFAULT false;

-- ============================================
-- ENHANCE BPP CONFIGURATIONS TABLE
-- ============================================
ALTER TABLE bpp_configurations ADD COLUMN IF NOT EXISTS business_profile_id VARCHAR(255);
ALTER TABLE bpp_configurations ADD COLUMN IF NOT EXISTS auto_generated BOOLEAN DEFAULT true;
ALTER TABLE bpp_configurations ADD COLUMN IF NOT EXISTS last_synced_at TIMESTAMP;
ALTER TABLE bpp_configurations ADD COLUMN IF NOT EXISTS product_count INTEGER DEFAULT 0;
ALTER TABLE bpp_configurations ADD COLUMN IF NOT EXISTS catalog_version INTEGER DEFAULT 1;

-- ============================================
-- ENHANCE API TESTS TABLE
-- ============================================
ALTER TABLE api_tests ADD COLUMN IF NOT EXISTS bpp_config_id VARCHAR(255);
ALTER TABLE api_tests ADD COLUMN IF NOT EXISTS callback_received BOOLEAN DEFAULT false;
ALTER TABLE api_tests ADD COLUMN IF NOT EXISTS callback_data JSONB;
ALTER TABLE api_tests ADD COLUMN IF NOT EXISTS callback_received_at TIMESTAMP;
ALTER TABLE api_tests ADD COLUMN IF NOT EXISTS test_type VARCHAR(50);

-- ============================================
-- CREATE AI PROCESSING LOGS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS ai_processing_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(255) NOT NULL,
  entity_type VARCHAR(50) NOT NULL, -- 'document', 'product', 'image'
  entity_id VARCHAR(255) NOT NULL,
  processing_type VARCHAR(50) NOT NULL, -- 'ocr', 'yolo', 'efficientnet', 'huggingface'
  status VARCHAR(20) NOT NULL, -- 'processing', 'completed', 'failed'
  input_data JSONB,
  output_data JSONB,
  confidence DECIMAL(5,2),
  processing_time_ms INTEGER,
  error_message TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ai_logs_user_id ON ai_processing_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_logs_entity ON ai_processing_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_ai_logs_status ON ai_processing_logs(status);

-- ============================================
-- CREATE PRODUCT ANALYSIS TABLE (YOLOv8)
-- ============================================
CREATE TABLE IF NOT EXISTS product_analysis (
  id VARCHAR(255) PRIMARY KEY,
  user_id VARCHAR(255),
  detected_objects JSONB,
  primary_category VARCHAR(255),
  attributes JSONB,
  colors JSONB,
  confidence_score DECIMAL(5,2),
  processing_method VARCHAR(50),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- CREATE WORKFLOW TRACKING TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS workflow_tracking (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(255) NOT NULL,
  workflow_name VARCHAR(100) NOT NULL,
  current_step VARCHAR(100) NOT NULL,
  step_status VARCHAR(20) NOT NULL, -- 'pending', 'in_progress', 'completed', 'failed'
  step_data JSONB,
  total_steps INTEGER,
  completed_steps INTEGER DEFAULT 0,
  started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_workflow_user_id ON workflow_tracking(user_id);
CREATE INDEX IF NOT EXISTS idx_workflow_status ON workflow_tracking(workflow_name, step_status);

-- ============================================
-- CREATE ONDC CATALOG EXPORT TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS ondc_catalog_exports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(255) NOT NULL,
  bpp_config_id VARCHAR(255),
  catalog_json JSONB NOT NULL,
  product_count INTEGER,
  export_version INTEGER DEFAULT 1,
  is_current BOOLEAN DEFAULT true,
  exported_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_catalog_exports_user_id ON ondc_catalog_exports(user_id);
CREATE INDEX IF NOT EXISTS idx_catalog_exports_current ON ondc_catalog_exports(user_id, is_current);

-- ============================================
-- ADD FOREIGN KEY CONSTRAINTS
-- ============================================
ALTER TABLE bpp_configurations 
  ADD CONSTRAINT fk_bpp_business_profile 
  FOREIGN KEY (business_profile_id) 
  REFERENCES business_profiles(id) 
  ON DELETE SET NULL;

ALTER TABLE api_tests 
  ADD CONSTRAINT fk_api_test_bpp_config 
  FOREIGN KEY (bpp_config_id) 
  REFERENCES bpp_configurations(id) 
  ON DELETE SET NULL;

-- ============================================
-- CREATE WORKFLOW STEPS TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS workflow_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id UUID REFERENCES workflow_tracking(id) ON DELETE CASCADE,
  user_id VARCHAR(255) NOT NULL,
  step_name VARCHAR(100) NOT NULL,
  step_order INTEGER NOT NULL,
  status VARCHAR(20) NOT NULL, -- 'pending', 'in_progress', 'completed', 'failed'
  started_at TIMESTAMP,
  completed_at TIMESTAMP,
  error_message TEXT,
  step_data JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_workflow_steps_workflow_id ON workflow_steps(workflow_id);
CREATE INDEX IF NOT EXISTS idx_workflow_steps_user_id ON workflow_steps(user_id);
CREATE INDEX IF NOT EXISTS idx_workflow_steps_status ON workflow_steps(status);

-- ============================================
-- CREATE VIEWS FOR EASY QUERYING
-- ============================================

-- View: Complete Product Information
CREATE OR REPLACE VIEW v_products_complete AS
SELECT 
  p.*, 
  tm.ondc_category_id, 
  tm.ondc_category_name, 
  tm.taxonomy_code as mapped_taxonomy_code, 
  tm.combined_confidence as taxonomy_confidence,
  COUNT(DISTINCT pi.id) as image_count,
  COUNT(DISTINCT pv.id) as variant_count
FROM products p
LEFT JOIN taxonomy_mappings tm ON p.id::text = tm.product_id
LEFT JOIN product_images pi ON p.id = pi.product_id
LEFT JOIN product_variants pv ON p.id = pv.product_id
GROUP BY p.id, tm.ondc_category_id, tm.ondc_category_name, tm.taxonomy_code, tm.combined_confidence;

-- View: User Onboarding Progress
CREATE OR REPLACE VIEW v_user_onboarding_progress AS
SELECT 
  u.id as user_id,
  u.email,
  bp.business_name,
  COUNT(DISTINCT d.id) as documents_uploaded,
  COUNT(DISTINCT p.id) as products_created,
  COUNT(DISTINCT tm.id) as products_mapped,
  COUNT(DISTINCT cc.id) as compliance_checks_run,
  COUNT(DISTINCT bc.id) as bpp_configs_created,
  COUNT(DISTINCT at.id) as api_tests_run
FROM users u
LEFT JOIN business_profiles bp ON u.id = bp.user_id
LEFT JOIN documents d ON u.id = d.user_id
LEFT JOIN products p ON u.id = p.user_id
LEFT JOIN taxonomy_mappings tm ON u.id = tm.user_id
LEFT JOIN compliance_checks cc ON u.id = cc.user_id
LEFT JOIN bpp_configurations bc ON u.id = bc.user_id
LEFT JOIN api_tests at ON u.id = at.user_id
GROUP BY u.id, u.email, bp.business_name;

-- ============================================
-- GRANT PERMISSIONS (if needed)
-- ============================================
-- GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO your_user;
-- GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO your_user;

-- ============================================
-- CREATE WORKFLOWS TABLE (if not exists)
-- ============================================
CREATE TABLE IF NOT EXISTS workflows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(255) NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'started', -- started, in_progress, completed, failed
  current_step VARCHAR(100),
  completed_steps JSONB DEFAULT '[]',
  total_steps INTEGER DEFAULT 0,
  started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  completed_at TIMESTAMP WITH TIME ZONE,
  result JSONB,
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table for storing BPP configurations
CREATE TABLE IF NOT EXISTS bpp_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(255) NOT NULL,
  bpp_id VARCHAR(255) NOT NULL,
  bpp_uri VARCHAR(500) NOT NULL,
  subscriber_id VARCHAR(500) NOT NULL,
  unique_key_id VARCHAR(500),
  encryption_public_key TEXT,
  signing_public_key TEXT,
  city VARCHAR(100),
  country VARCHAR(10),
  ttl INTEGER DEFAULT 1000,
  domain VARCHAR(100),
  provider JSONB,
  fulfillment JSONB,
  payment JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table for storing API test results
CREATE TABLE IF NOT EXISTS api_tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(255) NOT NULL,
  endpoint VARCHAR(100) NOT NULL,
  method VARCHAR(10) NOT NULL,
  status_code INTEGER,
  response_time INTEGER, -- in milliseconds
  success BOOLEAN DEFAULT FALSE,
  response_body JSONB,
  error_message TEXT,
  test_data JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table for storing compliance checks
CREATE TABLE IF NOT EXISTS compliance_checks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(255) NOT NULL,
  business_profile_id UUID NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'pending', -- pending, passed, failed
  checks_performed JSONB,
  results JSONB,
  overall_compliance_score DECIMAL(5,2) DEFAULT 0.00, -- 0.00 to 100.00
  recommendations JSONB DEFAULT '[]',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table for storing unified documents (processed through our AI services)
CREATE TABLE IF NOT EXISTS unified_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(255) NOT NULL,
  document_type VARCHAR(100) NOT NULL,
  extracted_fields JSONB,
  confidence_score DECIMAL(3,2) DEFAULT 0.00,
  processing_method VARCHAR(100),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table for storing unified products (processed through our AI services)
CREATE TABLE IF NOT EXISTS unified_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(255) NOT NULL,
  title VARCHAR(500) NOT NULL,
  description TEXT,
  category VARCHAR(255),
  subcategory VARCHAR(255),
  attributes JSONB,
  colors JSONB,
  features JSONB,
  specifications JSONB,
  keywords JSONB,
  detected_objects JSONB,
  confidence_score DECIMAL(3,2) DEFAULT 0.00,
  processing_method VARCHAR(100),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- CREATE API LOGS TABLE (as requested)
-- ============================================
CREATE TABLE IF NOT EXISTS api_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(255) NOT NULL,
  endpoint VARCHAR(100) NOT NULL,
  request_payload JSONB,
  response_payload JSONB,
  status VARCHAR(20) NOT NULL, -- 'success', 'error', 'timeout'
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================
-- CREATE CALLBACK LOGS TABLE (as requested)
-- ============================================
CREATE TABLE IF NOT EXISTS callback_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id VARCHAR(255) NOT NULL,
  endpoint VARCHAR(100) NOT NULL,
  payload JSONB,
  status VARCHAR(20) NOT NULL, -- 'received', 'processed', 'failed'
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for better performance
CREATE INDEX IF NOT EXISTS idx_workflows_user_id ON workflows(user_id);
CREATE INDEX IF NOT EXISTS idx_workflows_status ON workflows(status);
CREATE INDEX IF NOT EXISTS idx_bpp_configs_user_id ON bpp_configs(user_id);
CREATE INDEX IF NOT EXISTS idx_api_tests_user_id ON api_tests(user_id);
CREATE INDEX IF NOT EXISTS idx_compliance_checks_user_id ON compliance_checks(user_id);
CREATE INDEX IF NOT EXISTS idx_unified_documents_user_id ON unified_documents(user_id);
CREATE INDEX IF NOT EXISTS idx_unified_products_user_id ON unified_products(user_id);
CREATE INDEX IF NOT EXISTS idx_api_logs_user_id ON api_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_api_logs_endpoint ON api_logs(endpoint);
CREATE INDEX IF NOT EXISTS idx_callback_logs_user_id ON callback_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_callback_logs_endpoint ON callback_logs(endpoint);

-- ============================================
-- COMPLETION MESSAGE
-- ============================================
DO $$
BEGIN
  RAISE NOTICE '✅ Enhanced database schema created successfully!';
  RAISE NOTICE '📊 New tables: product_images, product_variants, ai_processing_logs, workflow_tracking, ondc_catalog_exports, workflows, bpp_configs, api_tests, compliance_checks, unified_documents, unified_products';
  RAISE NOTICE '🔧 Enhanced tables: products, taxonomy_mappings, compliance_checks, bpp_configurations, api_tests';
  RAISE NOTICE '👁️ Views created: v_products_complete, v_user_onboarding_progress';
END $$;
