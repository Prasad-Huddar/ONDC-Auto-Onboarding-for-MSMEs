const fs = require('fs');
const path = require('path');

const targetFile = path.join(__dirname, 'client/pages/ComplianceCheck.tsx');

let content = fs.readFileSync(targetFile, 'utf8');

// 1. Add missing imports
if (!content.includes('import { Input }')) {
  content = content.replace(
    /import {\n  Shield,\n  CheckCircle,\n  AlertTriangle,\n  AlertCircle,\n  RefreshCw,\n  Download,\n  FileText,\n  ArrowRight,\n  Zap,\n  Target,\n  Settings,\n  Code,\n  Database,\n  CheckCircle2,\n  XCircle,\n  X,\n  XCircle as XIcon\n} from 'lucide-react';/g,
    `import {
  Shield,
  CheckCircle,
  AlertTriangle,
  AlertCircle,
  RefreshCw,
  Download,
  FileText,
  ArrowRight,
  Zap,
  Target,
  Settings,
  Code,
  Database,
  CheckCircle2,
  XCircle,
  X,
  XCircle as XIcon,
  Edit2,
  Save
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';`
  );
}

// 2. Add state declarations
const oldState = `  const [selectedSection, setSelectedSection] = useState<ComplianceSection | null>(null);\n  const [showDetailsModal, setShowDetailsModal] = useState(false);`;
const newState = `  const [selectedSection, setSelectedSection] = useState<ComplianceSection | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [activeFixId, setActiveFixId] = useState<string | null>(null);
  const [fixFormData, setFixFormData] = useState<any>({});
  const [isFixSaving, setIsFixSaving] = useState(false);`;

if (!content.includes('activeFixId')) {
  content = content.replace(oldState, newState);
}

// 3. Add handleManualFixSubmit and replace viewSectionDetails
const oldViewSectionDetails = `  const viewSectionDetails = (section: ComplianceSection) => {
    setSelectedSection(section);
    setShowDetailsModal(true);
  };`;

const newFunctions = `  const viewSectionDetails = (section: ComplianceSection) => {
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
        const updateDocField = async (fieldKey: string, fieldValue: any) => {
          const res = await fetch('/api/business-docs/update-field', {
            method: 'POST',
            headers: authHeaders,
            body: JSON.stringify({ fieldKey, fieldValue })
          });
          if (!res.ok) {
            const data = await res.json();
            throw new Error(data.error || 'Failed to update field');
          }
        };

        if (issue.code === 'DOC001') {
          await updateDocField('gstin', fixFormData.gstin);
        } else if (issue.code === 'DOC002' || issue.code === 'DOC003') {
          await updateDocField('business_name', fixFormData.business_name);
        } else if (issue.code === 'DOC004') {
          await updateDocField('address', fixFormData.address);
        } else if (issue.code === 'DOC005') {
          await updateDocField('bank_name', fixFormData.bank_name);
          await updateDocField('bank_account_number', fixFormData.bank_account_number);
          await updateDocField('bank_ifsc_code', fixFormData.bank_ifsc_code);
        }
      } else if (issue.code.startsWith('CAT') || issue.code.startsWith('SCH')) {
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
          
          const res = await fetch(\`/api/products/\${productId}\`, { 
            method: 'PUT', 
            headers: authHeaders, 
            body: JSON.stringify(updateData) 
          });
          if (!res.ok) {
            const data = await res.json();
            throw new Error(data.error || 'Failed to update product');
          }
        }
      }

      toast.success('Successfully saved data!');
      setActiveFixId(null);
      setFixFormData({});
      toast.info('Re-running compliance check with updated data...');
      await runComplianceCheck();
    } catch (error: any) {
      console.error('Manual fix failed:', error);
      toast.error('Failed to save data. Please try again.');
    } finally {
      setIsFixSaving(false);
    }
  };`;

if (!content.includes('handleManualFixSubmit')) {
  content = content.replace(oldViewSectionDetails, newFunctions);
}

// 4. Inject Modal UI and Dark Mode fixes
const oldModal = `{/* Details Modal */}
      {showDetailsModal && selectedSection && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4" onClick={() => setShowDetailsModal(false)}>
          <div className="bg-white dark:bg-gray-800 rounded-lg max-w-4xl w-full max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  {getSectionStatusIcon(selectedSection.status)}
                  <div>
                    <h2 className="text-xl font-bold dark:text-white">{selectedSection.title}</h2>
                    <p className="text-gray-600 dark:text-gray-400">{selectedSection.description}</p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowDetailsModal(false)}
                >
                  <XCircle className="h-5 w-5" />
                </Button>
              </div>

              <div className="mb-4">
                <div className="flex items-center gap-4 mb-2">
                  <Badge className={selectedSection.status === 'pass' ? 'bg-green-100 text-green-800' :
                    selectedSection.status === 'warning' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-red-100 text-red-800'}>
                    {selectedSection.status.toUpperCase()}
                  </Badge>
                  <span className="text-sm text-gray-600">
                    Score: {selectedSection.score}/{selectedSection.maxScore}
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className={\`h-2 rounded-full \${selectedSection.status === 'pass' ? 'bg-green-500' :
                      selectedSection.status === 'warning' ? 'bg-yellow-500' : 'bg-red-500'
                      }\`}
                    style={{ width: \`\${(selectedSection.score / selectedSection.maxScore) * 100}%\` }}
                  ></div>
                </div>
              </div>

              {selectedSection.issues.length > 0 ? (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-lg dark:text-white">Issues Found ({selectedSection.issues.length})</h3>
                    <div className="flex gap-2">
                      <Badge className="bg-red-100 text-red-800">
                        {selectedSection.issues.filter(i => i.category === 'CRITICAL').length} Critical
                      </Badge>
                      <Badge className="bg-yellow-100 text-yellow-800">
                        {selectedSection.issues.filter(i => i.category === 'WARNING').length} Warnings
                      </Badge>
                      <Badge className="bg-blue-100 text-blue-800">
                        {selectedSection.issues.filter(i => i.category === 'INFO').length} Info
                      </Badge>
                    </div>
                  </div>

                  {/* Group issues by severity */}
                  {(['CRITICAL', 'WARNING', 'INFO'] as const).map(severity => {
                    const severityIssues = selectedSection.issues.filter(issue => issue.category === severity);
                    if (severityIssues.length === 0) return null;

                    return (
                      <div key={severity} className="space-y-3">
                        <h4 className={\`font-medium text-sm uppercase tracking-wide \${severity === 'CRITICAL' ? 'text-red-600' :
                          severity === 'WARNING' ? 'text-yellow-600' : 'text-blue-600'
                          }\`}>
                          {severity} Issues ({severityIssues.length})
                        </h4>
                        <div className="space-y-3">
                          {severityIssues.map((issue) => (
                            <div key={issue.id} className={\`border rounded-lg p-4 \${severity === 'CRITICAL' ? 'border-red-200 bg-red-50/30 dark:bg-red-900/10' :
                              severity === 'WARNING' ? 'border-yellow-200 bg-yellow-50/30 dark:bg-yellow-900/10' :
                                'border-blue-200 bg-blue-50/30 dark:bg-blue-900/10'
                              }\`}>
                              <div className="flex items-start gap-3">
                                {getIssueIcon(issue.category)}
                                <div className="flex-1">
                                  <div className="flex items-center gap-2 mb-2">
                                    <h4 className="font-medium dark:text-white">{issue.title}</h4>
                                    <Badge variant="outline" className="text-xs">
                                      {issue.code}
                                    </Badge>
                                    <Badge variant={issue.status === 'fixed' ? 'default' :
                                      issue.status === 'pending' ? 'destructive' : 'secondary'}>
                                      {issue.status}
                                    </Badge>
                                    {issue.autoFixable && (
                                      <Badge className="bg-green-100 text-green-800 text-xs">
                                        Auto-fixable
                                      </Badge>
                                    )}
                                  </div>
                                  <p className="text-gray-600 dark:text-gray-400 mb-3">{issue.description}</p>
                                  <div className={\`p-3 rounded border-l-4 \${severity === 'CRITICAL' ? 'bg-red-50 dark:bg-red-900/20 border-red-400' :
                                    severity === 'WARNING' ? 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-400' :
                                      'bg-blue-50 dark:bg-blue-900/20 border-blue-400'
                                    }\`}>
                                    <p className={\`text-sm font-medium mb-1 \${severity === 'CRITICAL' ? 'text-red-900 dark:text-red-100' :
                                      severity === 'WARNING' ? 'text-yellow-900 dark:text-yellow-100' :
                                        'text-blue-900 dark:text-blue-100'
                                      }\`}>
                                      Suggested Solution:
                                    </p>
                                    <p className={\`text-sm \${severity === 'CRITICAL' ? 'text-red-800 dark:text-red-200' :
                                      severity === 'WARNING' ? 'text-yellow-800 dark:text-yellow-200' :
                                        'text-blue-800 dark:text-blue-200'
                                      }\`}>{issue.solution}</p>
                                    
                                    {/* Example for taxonomy mapping issues */}
                                    {issue.code === 'TAX001' && (
                                      <div className="mt-3 p-2 bg-white/50 dark:bg-white/10 rounded">
                                        <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Example:</p>
                                        <div className="text-xs space-y-1">
                                          <div><span className="font-medium">Product:</span> Blue Shirt</div>
                                          <div><span className="font-medium">Issue:</span> Missing taxonomy code</div>
                                          <div><span className="font-medium">Status:</span> Pending</div>
                                          <div><span className="font-medium">Fix:</span> Assign ONDC taxonomy</div>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                  {issue.references.length > 0 && (
                                    <div className="mt-3">
                                      <p className="text-xs text-gray-500 mb-2">References:</p>
                                      <div className="flex flex-wrap gap-1">
                                        {issue.references.map((ref, index) => (
                                          <Badge key={index} variant="outline" className="text-xs">
                                            {ref}
                                          </Badge>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8">
                  <CheckCircle className="mx-auto h-12 w-12 text-green-500 mb-3" />
                  <p className="text-lg font-medium dark:text-white">All Clear!</p>
                  <p className="text-gray-600 dark:text-gray-400">No issues found in this section.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}`;

const newModal = `{/* Details Modal */}
      {showDetailsModal && selectedSection && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={() => setShowDetailsModal(false)}>
          <div className="bg-card text-card-foreground rounded-lg max-w-4xl w-full max-h-[80vh] overflow-y-auto shadow-2xl border border-border" onClick={(e) => e.stopPropagation()}>
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  {getSectionStatusIcon(selectedSection.status)}
                  <div>
                    <h2 className="text-xl font-bold">{selectedSection.title}</h2>
                    <p className="text-muted-foreground">{selectedSection.description}</p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowDetailsModal(false)}
                >
                  <XCircle className="h-5 w-5" />
                </Button>
              </div>

              <div className="mb-4">
                <div className="flex items-center gap-4 mb-2">
                  <Badge className={selectedSection.status === 'pass' ? 'bg-green-100 text-green-800' :
                    selectedSection.status === 'warning' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-red-100 text-red-800'}>
                    {selectedSection.status.toUpperCase()}
                  </Badge>
                  <span className="text-sm text-muted-foreground">
                    Score: {selectedSection.score}/{selectedSection.maxScore}
                  </span>
                </div>
                <div className="w-full bg-secondary rounded-full h-2">
                  <div
                    className={\`h-2 rounded-full \${selectedSection.status === 'pass' ? 'bg-green-500' :
                      selectedSection.status === 'warning' ? 'bg-yellow-500' : 'bg-red-500'
                      }\`}
                    style={{ width: \`\${(selectedSection.score / selectedSection.maxScore) * 100}%\` }}
                  ></div>
                </div>
              </div>

              {selectedSection.issues.length > 0 ? (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-lg">Issues Found ({selectedSection.issues.length})</h3>
                    <div className="flex gap-2">
                      <Badge className="bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400 border-none">
                        {selectedSection.issues.filter(i => i.category === 'CRITICAL').length} Critical
                      </Badge>
                      <Badge className="bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400 border-none">
                        {selectedSection.issues.filter(i => i.category === 'WARNING').length} Warnings
                      </Badge>
                      <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 border-none">
                        {selectedSection.issues.filter(i => i.category === 'INFO').length} Info
                      </Badge>
                    </div>
                  </div>

                  {/* Group issues by severity */}
                  {(['CRITICAL', 'WARNING', 'INFO'] as const).map(severity => {
                    const severityIssues = selectedSection.issues.filter(issue => issue.category === severity);
                    if (severityIssues.length === 0) return null;

                    return (
                      <div key={severity} className="space-y-3">
                        <h4 className={\`font-medium text-sm uppercase tracking-wide \${severity === 'CRITICAL' ? 'text-red-600 dark:text-red-400' :
                          severity === 'WARNING' ? 'text-yellow-600 dark:text-yellow-400' : 'text-blue-600 dark:text-blue-400'
                          }\`}>
                          {severity} Issues ({severityIssues.length})
                        </h4>
                        <div className="space-y-3">
                          {severityIssues.map((issue) => (
                            <div key={issue.id} className={\`border rounded-lg p-4 \${severity === 'CRITICAL' ? 'border-red-200 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/20' :
                              severity === 'WARNING' ? 'border-yellow-200 dark:border-yellow-900/50 bg-yellow-50/50 dark:bg-yellow-950/20' :
                                'border-blue-200 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-950/20'
                              }\`}>
                              <div className="flex items-start gap-3">
                                {getIssueIcon(issue.category)}
                                <div className="flex-1">
                                  <div className="flex items-center gap-2 mb-2">
                                    <h4 className="font-medium">{issue.title}</h4>
                                    <Badge variant="outline" className="text-xs bg-background/50">
                                      {issue.code}
                                    </Badge>
                                    <Badge variant={issue.status === 'fixed' ? 'default' :
                                      issue.status === 'pending' ? 'destructive' : 'secondary'}>
                                      {issue.status}
                                    </Badge>
                                    {issue.autoFixable && (
                                      <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 text-xs border-none">
                                        Auto-fixable
                                      </Badge>
                                    )}
                                  </div>
                                  <p className="text-muted-foreground text-sm mb-3">{issue.description}</p>
                                  
                                  <div className={\`p-3 rounded border-l-4 \${severity === 'CRITICAL' ? 'bg-red-100/50 dark:bg-red-900/20 border-red-400 dark:border-red-500' :
                                    severity === 'WARNING' ? 'bg-yellow-100/50 dark:bg-yellow-900/20 border-yellow-400 dark:border-yellow-500' :
                                      'bg-blue-100/50 dark:bg-blue-900/20 border-blue-400 dark:border-blue-500'
                                    }\`}>
                                    <p className={\`text-sm font-medium mb-1 \${severity === 'CRITICAL' ? 'text-red-900 dark:text-red-300' :
                                      severity === 'WARNING' ? 'text-yellow-900 dark:text-yellow-300' :
                                        'text-blue-900 dark:text-blue-300'
                                      }\`}>
                                      Suggested Solution:
                                    </p>
                                    <p className={\`text-sm \${severity === 'CRITICAL' ? 'text-red-800 dark:text-red-200' :
                                      severity === 'WARNING' ? 'text-yellow-800 dark:text-yellow-200' :
                                        'text-blue-800 dark:text-blue-200'
                                      }\`}>{issue.solution}</p>
                                    
                                    {/* Example for taxonomy mapping issues */}
                                    {issue.code === 'TAX001' && (
                                      <div className="mt-3 p-2 bg-background/50 rounded border border-border">
                                        <p className="text-xs font-medium text-muted-foreground mb-1">Example:</p>
                                        <div className="text-xs space-y-1">
                                          <div><span className="font-medium text-foreground">Product:</span> Blue Shirt</div>
                                          <div><span className="font-medium text-foreground">Issue:</span> Missing taxonomy code</div>
                                          <div><span className="font-medium text-foreground">Status:</span> Pending</div>
                                          <div><span className="font-medium text-foreground">Fix:</span> Assign ONDC taxonomy</div>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                  
                                  {issue.references.length > 0 && (
                                    <div className="mt-3">
                                      <p className="text-xs text-muted-foreground mb-2">References:</p>
                                      <div className="flex flex-wrap gap-1">
                                        {issue.references.map((ref, index) => (
                                          <Badge key={index} variant="outline" className="text-xs bg-background">
                                            {ref}
                                          </Badge>
                                        ))}
                                      </div>
                                    </div>
                                  )}

                                  <div className="flex gap-2 mt-4">
                                    {issue.autoFixable && issue.status === 'pending' && (
                                      <Button
                                        size="sm"
                                        onClick={() => fixIssue(selectedSection.id, issue.id)}
                                        className="bg-green-600 hover:bg-green-700 text-white"
                                      >
                                        <Zap className="h-3 w-3 mr-1" />
                                        Auto Fix
                                      </Button>
                                    )}
                                    {!issue.autoFixable && issue.status === 'pending' && (
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="bg-background"
                                        onClick={() => {
                                          setActiveFixId(activeFixId === issue.id ? null : issue.id);
                                          setFixFormData({});
                                        }}
                                      >
                                        <Edit2 className="h-3 w-3 mr-1" />
                                        {activeFixId === issue.id ? 'Cancel Fix' : 'Fix Manually'}
                                      </Button>
                                    )}
                                     {issue.status === 'pending' && (
                                       <>
                                         <Button
                                           size="sm"
                                           variant="ghost"
                                           onClick={() => ignoreIssue(selectedSection.id, issue.id)}
                                         >
                                           Ignore
                                         </Button>
                                         <Button
                                           size="sm"
                                           variant="ghost"
                                           onClick={() => setShowDetailsModal(false)}
                                         >
                                           <X className="h-3 w-3 mr-1" />
                                           Close
                                         </Button>
                                       </>
                                     )}
                                  </div>

                                  {/* INLINE FIX FORM */}
                                  {activeFixId === issue.id && (
                                    <div className="mt-4 p-4 border rounded-md border-border bg-background shadow-sm">
                                      <h5 className="font-semibold text-sm mb-3">Provide Missing Information</h5>
                                      
                                      {issue.code === 'DOC001' && (
                                        <div className="space-y-2">
                                          <Label>GSTIN</Label>
                                          <Input 
                                            placeholder="e.g. 29ABCDE1234F1Z5" 
                                            value={fixFormData.gstin || ''} 
                                            onChange={e => setFixFormData({...fixFormData, gstin: e.target.value})}
                                          />
                                        </div>
                                      )}

                                      {(issue.code === 'DOC002' || issue.code === 'DOC003') && (
                                        <div className="space-y-2">
                                          <Label>Business / Organization Name</Label>
                                          <Input 
                                            placeholder="e.g. Acme Corp" 
                                            value={fixFormData.business_name || ''} 
                                            onChange={e => setFixFormData({...fixFormData, business_name: e.target.value})}
                                          />
                                        </div>
                                      )}

                                      {issue.code === 'DOC004' && (
                                        <div className="space-y-2">
                                          <Label>Store Address</Label>
                                          <Textarea 
                                            placeholder="Enter full store address..." 
                                            value={fixFormData.address || ''} 
                                            onChange={e => setFixFormData({...fixFormData, address: e.target.value})}
                                          />
                                        </div>
                                      )}

                                      {issue.code === 'DOC005' && (
                                        <div className="space-y-3">
                                          <div className="space-y-2">
                                            <Label>Bank Name</Label>
                                            <Input placeholder="e.g. HDFC Bank" value={fixFormData.bank_name || ''} onChange={e => setFixFormData({...fixFormData, bank_name: e.target.value})} />
                                          </div>
                                          <div className="space-y-2">
                                            <Label>Account Number</Label>
                                            <Input placeholder="Enter account number" value={fixFormData.bank_account_number || ''} onChange={e => setFixFormData({...fixFormData, bank_account_number: e.target.value})} />
                                          </div>
                                          <div className="space-y-2">
                                            <Label>IFSC Code</Label>
                                            <Input placeholder="e.g. HDFC0001234" value={fixFormData.bank_ifsc_code || ''} onChange={e => setFixFormData({...fixFormData, bank_ifsc_code: e.target.value})} />
                                          </div>
                                        </div>
                                      )}

                                      {issue.code === 'CAT001' && (
                                        <div className="space-y-2">
                                          <Label>Product Image URL</Label>
                                          <Input 
                                            placeholder="https://..." 
                                            value={fixFormData.image_url || ''} 
                                            onChange={e => setFixFormData({...fixFormData, image_url: e.target.value})}
                                          />
                                        </div>
                                      )}

                                      {(issue.code === 'CAT002' || issue.code === 'SCH002') && (
                                        <div className="space-y-2">
                                          <Label>Product Description</Label>
                                          <Textarea 
                                            placeholder="Enter a detailed description..." 
                                            value={fixFormData.description || ''} 
                                            onChange={e => setFixFormData({...fixFormData, description: e.target.value})}
                                          />
                                        </div>
                                      )}

                                      {issue.code === 'SCH001' && (
                                        <div className="space-y-2">
                                          <Label>ONDC Category Code</Label>
                                          <Input 
                                            placeholder="e.g. F&B" 
                                            value={fixFormData.category_id || ''} 
                                            onChange={e => setFixFormData({...fixFormData, category_id: e.target.value})}
                                          />
                                        </div>
                                      )}

                                      <div className="mt-4 flex justify-end gap-2">
                                        <Button variant="outline" size="sm" onClick={() => { setActiveFixId(null); setFixFormData({}); }}>
                                          Cancel
                                        </Button>
                                        <Button 
                                          size="sm" 
                                          onClick={() => handleManualFixSubmit(issue)}
                                          disabled={isFixSaving}
                                        >
                                          {isFixSaving ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                                          Save & Apply Fix
                                        </Button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8">
                  <CheckCircle className="mx-auto h-12 w-12 text-green-500 mb-3" />
                  <p className="text-lg font-medium">All Clear!</p>
                  <p className="text-muted-foreground">No issues found in this section.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}`;

if (!content.includes('Provide Missing Information')) {
  // Try matching with regex to avoid whitespace issues
  const regex = /\{\/\* Details Modal \*\/\}([\s\S]*?)\n      \}\)/;
  content = content.replace(regex, newModal.replace(/\n      \}\)$/, '\n      })'));
}

fs.writeFileSync(targetFile, content);
console.log('ComplianceCheck.tsx successfully patched!');
