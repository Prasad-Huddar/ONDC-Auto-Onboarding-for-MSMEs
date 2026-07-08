-- Migration: Create products table
-- Description: Table for storing product catalog items

CREATE TABLE IF NOT EXISTS products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id VARCHAR(255) NOT NULL,
    name VARCHAR(500) NOT NULL,
    description TEXT,
    category VARCHAR(255),
    subcategory VARCHAR(255),
    taxonomy_code VARCHAR(100),
    price DECIMAL(10, 2) NOT NULL DEFAULT 0,
    mrp DECIMAL(10, 2),
    currency VARCHAR(10) DEFAULT 'INR',
    sku VARCHAR(100),
    hsn VARCHAR(20),
    weight DECIMAL(10, 3),
    dimensions JSONB,
    images JSONB,
    tags JSONB,
    in_stock BOOLEAN DEFAULT true,
    stock_quantity INTEGER DEFAULT 0,
    rating DECIMAL(3, 2),
    ondc_compliant BOOLEAN DEFAULT false,
    fulfillment_type VARCHAR(50) DEFAULT 'Delivery',
    country_of_origin VARCHAR(50) DEFAULT 'INDIA',
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for better performance
CREATE INDEX IF NOT EXISTS idx_products_user_id ON products(user_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_products_taxonomy_code ON products(taxonomy_code);
CREATE INDEX IF NOT EXISTS idx_products_created_at ON products(created_at);

-- Grant permissions (adjust as needed for your setup)
-- GRANT SELECT, INSERT, UPDATE, DELETE ON products TO your_app_user;
