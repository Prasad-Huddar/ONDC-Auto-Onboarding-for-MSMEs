-- Migration: Create BPP config and related tables
-- Description: Tables for BPP configuration storage

-- BPP Configurations Table
CREATE TABLE IF NOT EXISTS bpp_configs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id VARCHAR(255) NOT NULL,
    config_name VARCHAR(255),
    provider_name VARCHAR(255),
    provider_id VARCHAR(255),
    subscriber_id VARCHAR(255),
    unique_key_id VARCHAR(255),
    ondc_domain VARCHAR(100) DEFAULT 'retail',
    bpp_base_url TEXT,
    callback_url TEXT,
    support_email VARCHAR(255),
    support_phone VARCHAR(50),
    core_version VARCHAR(20) DEFAULT '1.2.0',
    public_key TEXT,
    registry_url TEXT,
    signing_algorithm VARCHAR(50),
    config_data JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Index for faster queries
CREATE INDEX IF NOT EXISTS idx_bpp_configs_user_id ON bpp_configs(user_id);
CREATE INDEX IF NOT EXISTS idx_bpp_configs_created_at ON bpp_configs(created_at);

-- Add trigger for updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_bpp_configs_updated_at ON bpp_configs;
CREATE TRIGGER update_bpp_configs_updated_at 
    BEFORE UPDATE ON bpp_configs 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Grant permissions (adjust as needed for your setup)
-- GRANT SELECT, INSERT, UPDATE, DELETE ON bpp_configs TO your_app_user;
