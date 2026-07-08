-- Migration: Create compliance reports and issues tracking tables
-- Description: Tables for storing ONDC compliance validation results

-- Compliance Reports Table
CREATE TABLE IF NOT EXISTS compliance_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id VARCHAR(255) NOT NULL,
    user_id VARCHAR(255) NOT NULL,
    score INTEGER NOT NULL CHECK (score >= 0 AND score <= 100),
    status VARCHAR(50) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'passed', 'failed', 'completed')),
    issues_count INTEGER NOT NULL DEFAULT 0,
    fixed_issues_count INTEGER NOT NULL DEFAULT 0,
    pending_issues_count INTEGER NOT NULL DEFAULT 0,
    report_data JSONB,
    generated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Index for faster queries
CREATE INDEX IF NOT EXISTS idx_compliance_reports_business_id ON compliance_reports(business_id);
CREATE INDEX IF NOT EXISTS idx_compliance_reports_user_id ON compliance_reports(user_id);
CREATE INDEX IF NOT EXISTS idx_compliance_reports_status ON compliance_reports(status);
CREATE INDEX IF NOT EXISTS idx_compliance_reports_score ON compliance_reports(score);
CREATE INDEX IF NOT EXISTS idx_compliance_reports_created_at ON compliance_reports(created_at);

-- Compliance Issues Table
CREATE TABLE IF NOT EXISTS compliance_issues (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_id UUID NOT NULL REFERENCES compliance_reports(id) ON DELETE CASCADE,
    section VARCHAR(100) NOT NULL,
    item_name VARCHAR(255),
    issue_code VARCHAR(50) NOT NULL,
    issue_title VARCHAR(255) NOT NULL,
    issue_description TEXT,
    severity VARCHAR(20) NOT NULL CHECK (severity IN ('CRITICAL', 'WARNING', 'INFO')),
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'fixed', 'ignored')),
    solution TEXT,
    auto_fixable BOOLEAN DEFAULT FALSE,
    references_list TEXT[],
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Index for faster queries
CREATE INDEX IF NOT EXISTS idx_compliance_issues_report_id ON compliance_issues(report_id);
CREATE INDEX IF NOT EXISTS idx_compliance_issues_section ON compliance_issues(section);
CREATE INDEX IF NOT EXISTS idx_compliance_issues_severity ON compliance_issues(severity);
CREATE INDEX IF NOT EXISTS idx_compliance_issues_status ON compliance_issues(status);
CREATE INDEX IF NOT EXISTS idx_compliance_issues_issue_code ON compliance_issues(issue_code);

-- Compliance Section Scores Table (for detailed breakdown)
CREATE TABLE IF NOT EXISTS compliance_section_scores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_id UUID NOT NULL REFERENCES compliance_reports(id) ON DELETE CASCADE,
    section_id VARCHAR(50) NOT NULL,
    section_name VARCHAR(100) NOT NULL,
    score INTEGER NOT NULL CHECK (score >= 0 AND score <= 100),
    max_score INTEGER NOT NULL DEFAULT 100,
    issues_count INTEGER NOT NULL DEFAULT 0,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Index for faster queries
CREATE INDEX IF NOT EXISTS idx_compliance_section_scores_report_id ON compliance_section_scores(report_id);
CREATE INDEX IF NOT EXISTS idx_compliance_section_scores_section_id ON compliance_section_scores(section_id);

-- Add trigger for updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers
DROP TRIGGER IF EXISTS update_compliance_reports_updated_at ON compliance_reports;
CREATE TRIGGER update_compliance_reports_updated_at 
    BEFORE UPDATE ON compliance_reports 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_compliance_issues_updated_at ON compliance_issues;
CREATE TRIGGER update_compliance_issues_updated_at 
    BEFORE UPDATE ON compliance_issues 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_compliance_section_scores_updated_at ON compliance_section_scores;
CREATE TRIGGER update_compliance_section_scores_updated_at 
    BEFORE UPDATE ON compliance_section_scores 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Insert sample data for testing (optional)
-- INSERT INTO compliance_reports (business_id, user_id, score, status, issues_count) 
-- VALUES ('test-business-001', 'test-user-001', 85, 'completed', 3);

-- INSERT INTO compliance_issues (report_id, section, issue_code, issue_title, issue_description, severity, status, solution, auto_fixable)
-- SELECT id, 'business_documents', 'DOC001', 'Missing GST Document', 'GST certificate not found in uploaded documents', 'CRITICAL', 'pending', 'Upload valid GST certificate', false
-- FROM compliance_reports WHERE business_id = 'test-business-001';

-- Grant permissions (adjust as needed for your setup)
-- GRANT SELECT, INSERT, UPDATE, DELETE ON compliance_reports TO your_app_user;
-- GRANT SELECT, INSERT, UPDATE, DELETE ON compliance_issues TO your_app_user;
-- GRANT SELECT, INSERT, UPDATE, DELETE ON compliance_section_scores TO your_app_user;