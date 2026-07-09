const fs = require('fs');
const filePath = 'c:\\ONDC V1\\client\\pages\\ComplianceCheck.tsx';
const lines = fs.readFileSync(filePath, 'utf-8').split('\n');

const startIndex = lines.findIndex(l => l.includes('const ignoreIssue ='));
const endIndex = lines.findIndex(l => l.includes('// ONDC 1.2.0 Schema Validation'));

if (startIndex === -1 || endIndex === -1) {
  console.log("Could not find boundaries");
  process.exit(1);
}

const before = lines.slice(0, startIndex).join('\n');
const after = lines.slice(endIndex).join('\n');

const middle = `  const ignoreIssue = (sectionId: string, issueId: string) => {
    setSections(prev => prev.map(section => ({
      ...section,
      issues: section.issues.map(issue =>
        issue.id === issueId ? { ...issue, status: 'ignored' } : issue
      )
    })));
    if (selectedSection?.id === sectionId) {
      setSelectedSection(prev => prev ? {
        ...prev,
        issues: prev.issues.map(issue =>
          issue.id === issueId ? { ...issue, status: 'ignored' } : issue
        )
      } : null);
    }
    toast.success('Issue marked as ignored');
  };

  const viewSectionDetails = (section: ComplianceSection) => {
    setSelectedSection(section);
    setShowDetailsModal(true);
    setActiveFixId(null);
    setFixFormData({});
  };

  const handleManualFixSubmit = async (issue: ComplianceIssue) => {
    setIsFixSaving(true);
    try {
      const authHeaders = {
        'X-User-Id': userId || 'anonymous',
        'Content-Type': 'application/json',
      };

      if (issue.code.startsWith('DOC')) {
        // Business Document updates
        if (issue.code === 'DOC001') {
          await fetch('/api/business-docs/update-field', { method: 'POST', headers: authHeaders, body: JSON.stringify({ field: 'gstin', value: fixFormData.gstin }) });
        } else if (issue.code === 'DOC002' || issue.code === 'DOC003') {
          await fetch('/api/business-docs/update-field', { method: 'POST', headers: authHeaders, body: JSON.stringify({ field: 'organization_name', value: fixFormData.business_name }) });
        } else if (issue.code === 'DOC004') {
          await fetch('/api/business-docs/update-field', { method: 'POST', headers: authHeaders, body: JSON.stringify({ field: 'store_address', value: fixFormData.address }) });
        } else if (issue.code === 'DOC005') {
          await fetch('/api/business-docs/update-field', { method: 'POST', headers: authHeaders, body: JSON.stringify({ field: 'bank_name', value: fixFormData.bank_name }) });
          await fetch('/api/business-docs/update-field', { method: 'POST', headers: authHeaders, body: JSON.stringify({ field: 'bank_account_number', value: fixFormData.bank_account_number }) });
          await fetch('/api/business-docs/update-field', { method: 'POST', headers: authHeaders, body: JSON.stringify({ field: 'bank_ifsc_code', value: fixFormData.bank_ifsc_code }) });
        }
      } else if (issue.code.startsWith('CAT') || issue.code.startsWith('SCH')) {
        // Product updates
        // For products, the issue ID contains the product ID (e.g. sch004-{productId})
        const parts = issue.id.split('-');
        const productId = parts.length > 1 ? parts.slice(1).join('-') : null;
        
        if (productId) {
          const updateData: any = {};
          if (issue.code === 'CAT001') {
             updateData.images = [fixFormData.image_url];
          } else if (issue.code === 'CAT002' || issue.code === 'SCH002') {
             updateData.description = fixFormData.description;
          } else if (issue.code === 'SCH001') {
             updateData.category_id = fixFormData.category_id;
          }
          
          await fetch(\`/api/products/\${productId}\`, { 
            method: 'PUT', 
            headers: authHeaders, 
            body: JSON.stringify(updateData) 
          });
        }
      }

      toast.success('Successfully saved data!');
      
      // Clear form and active fix
      setActiveFixId(null);
      setFixFormData({});
      
      // Re-run compliance check automatically
      toast.info('Re-running compliance check with updated data...');
      await runComplianceCheck();

    } catch (error: any) {
      console.error('Manual fix failed:', error);
      toast.error('Failed to save data. Please try again.');
    } finally {
      setIsFixSaving(false);
    }
  };

  const getSectionStatusIcon = (status: ComplianceSection['status']) => {
    switch (status) {
      case 'pass':
        return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'warning':
        return <AlertTriangle className="h-5 w-5 text-yellow-500" />;
      case 'fail':
        return <AlertCircle className="h-5 w-5 text-red-500" />;
      default:
        return <Shield className="h-5 w-5 text-gray-400" />;
    }
  };

  const getIssueIcon = (category: ComplianceIssue['category']) => {
    switch (category) {
      case 'CRITICAL':
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      case 'WARNING':
        return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
      case 'INFO':
        return <Shield className="h-4 w-4 text-blue-500" />;
      default:
        return <Shield className="h-4 w-4 text-gray-400" />;
    }
  };

`;

fs.writeFileSync(filePath, before + '\n' + middle + after);
console.log("Successfully replaced block");
