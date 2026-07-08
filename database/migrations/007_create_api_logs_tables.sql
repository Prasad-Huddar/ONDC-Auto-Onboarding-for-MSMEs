-- Migration: Create api_logs and callback_logs tables
-- Description: Tables for logging API requests and callback data

-- API Logs Table
CREATE TABLE IF NOT EXISTS api_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id VARCHAR(255) NOT NULL,
    endpoint VARCHAR(100) NOT NULL,
    request_payload JSONB,
    response_payload JSONB,
    status VARCHAR(20) NOT NULL, -- 'success', 'error', 'timeout'
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Callback Logs Table
CREATE TABLE IF NOT EXISTS callback_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id VARCHAR(255) NOT NULL,
    endpoint VARCHAR(100) NOT NULL,
    payload JSONB,
    status VARCHAR(20) NOT NULL, -- 'received', 'processed', 'failed'
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for better performance
CREATE INDEX IF NOT EXISTS idx_api_logs_user_id ON api_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_api_logs_endpoint ON api_logs(endpoint);
CREATE INDEX IF NOT EXISTS idx_callback_logs_user_id ON callback_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_callback_logs_endpoint ON callback_logs(endpoint);
