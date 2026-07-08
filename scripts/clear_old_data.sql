-- Clear old business documents data to force re-extraction with new code

-- Delete old documents
DELETE FROM documents WHERE user_id = 'anonymous';

-- Delete old business profiles  
DELETE FROM business_profiles WHERE user_id = 'anonymous';

-- Verify deletion
SELECT COUNT(*) as remaining_documents FROM documents WHERE user_id = 'anonymous';
SELECT COUNT(*) as remaining_profiles FROM business_profiles WHERE user_id = 'anonymous';

-- Now you can re-upload your document and it will use the NEW extraction code!
