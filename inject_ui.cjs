const fs = require('fs');
const filePath = 'c:\\ONDC V1\\client\\pages\\ComplianceCheck.tsx';
let content = fs.readFileSync(filePath, 'utf-8');

// 1. Fix dark mode text for h2
content = content.replace(
  '<h2 className="text-xl font-bold">{selectedSection.title}</h2>',
  '<h2 className="text-xl font-bold dark:text-white">{selectedSection.title}</h2>'
);

// 2. Fix dark mode text for h3
content = content.replace(
  '<h3 className="font-semibold text-lg">Issues Found ({selectedSection.issues.length})</h3>',
  '<h3 className="font-semibold text-lg dark:text-white">Issues Found ({selectedSection.issues.length})</h3>'
);

// 3. Fix dark mode text for h4
content = content.replace(
  /<h4 className="font-medium">\{issue\.title\}<\/h4>/g,
  '<h4 className="font-medium dark:text-white">{issue.title}</h4>'
);

// 4. Update the buttons and add the inline fix form
const buttonsSection = `                                   <div className="flex gap-2 mt-4">
                                     {issue.autoFixable && issue.status === 'pending' && (
                                       <Button
                                         size="sm"
                                         onClick={() => fixIssue(selectedSection.id, issue.id)}
                                         className="bg-green-600 hover:bg-green-700"
                                       >
                                         <Zap className="h-3 w-3 mr-1" />
                                         Auto Fix
                                       </Button>
                                     )}
                                      {issue.status === 'pending' && (
                                        <>
                                          <Button
                                            size="sm"
                                            variant="outline"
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
                                      )}`;

const newButtonsSection = `                                   <div className="flex gap-2 mt-4">
                                     {issue.autoFixable && issue.status === 'pending' && (
                                       <Button
                                         size="sm"
                                         onClick={() => fixIssue(selectedSection.id, issue.id)}
                                         className="bg-green-600 hover:bg-green-700"
                                       >
                                         <Zap className="h-3 w-3 mr-1" />
                                         Auto Fix
                                       </Button>
                                     )}
                                     {!issue.autoFixable && issue.status === 'pending' && (
                                       <Button
                                         size="sm"
                                         variant="outline"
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
                                      <div className="mt-4 p-4 border rounded-md dark:border-gray-700 bg-white dark:bg-gray-800">
                                        <h5 className="font-semibold text-sm mb-3 dark:text-gray-200">Provide Missing Information</h5>
                                        
                                        {issue.code === 'DOC001' && (
                                          <div className="space-y-2">
                                            <Label className="dark:text-gray-300">GSTIN</Label>
                                            <Input 
                                              placeholder="e.g. 29ABCDE1234F1Z5" 
                                              value={fixFormData.gstin || ''} 
                                              onChange={e => setFixFormData({...fixFormData, gstin: e.target.value})}
                                            />
                                          </div>
                                        )}

                                        {(issue.code === 'DOC002' || issue.code === 'DOC003') && (
                                          <div className="space-y-2">
                                            <Label className="dark:text-gray-300">Business / Organization Name</Label>
                                            <Input 
                                              placeholder="e.g. Acme Corp" 
                                              value={fixFormData.business_name || ''} 
                                              onChange={e => setFixFormData({...fixFormData, business_name: e.target.value})}
                                            />
                                          </div>
                                        )}

                                        {issue.code === 'DOC004' && (
                                          <div className="space-y-2">
                                            <Label className="dark:text-gray-300">Store Address</Label>
                                            <Textarea 
                                              placeholder="Full address of your business" 
                                              value={fixFormData.address || ''} 
                                              onChange={e => setFixFormData({...fixFormData, address: e.target.value})}
                                            />
                                          </div>
                                        )}

                                        {issue.code === 'DOC005' && (
                                          <div className="space-y-3">
                                            <div className="space-y-2">
                                              <Label className="dark:text-gray-300">Bank Name</Label>
                                              <Input 
                                                placeholder="e.g. HDFC Bank" 
                                                value={fixFormData.bank_name || ''} 
                                                onChange={e => setFixFormData({...fixFormData, bank_name: e.target.value})}
                                              />
                                            </div>
                                            <div className="space-y-2">
                                              <Label className="dark:text-gray-300">Account Number</Label>
                                              <Input 
                                                placeholder="e.g. 1234567890" 
                                                value={fixFormData.bank_account_number || ''} 
                                                onChange={e => setFixFormData({...fixFormData, bank_account_number: e.target.value})}
                                              />
                                            </div>
                                            <div className="space-y-2">
                                              <Label className="dark:text-gray-300">IFSC Code</Label>
                                              <Input 
                                                placeholder="e.g. HDFC0001234" 
                                                value={fixFormData.bank_ifsc_code || ''} 
                                                onChange={e => setFixFormData({...fixFormData, bank_ifsc_code: e.target.value})}
                                              />
                                            </div>
                                          </div>
                                        )}

                                        {issue.code === 'CAT001' && (
                                          <div className="space-y-2">
                                            <Label className="dark:text-gray-300">Image URL</Label>
                                            <Input 
                                              placeholder="https://example.com/image.jpg" 
                                              value={fixFormData.image_url || ''} 
                                              onChange={e => setFixFormData({...fixFormData, image_url: e.target.value})}
                                            />
                                          </div>
                                        )}

                                        {(issue.code === 'CAT002' || issue.code === 'SCH002') && (
                                          <div className="space-y-2">
                                            <Label className="dark:text-gray-300">Product Description</Label>
                                            <Textarea 
                                              placeholder="Detailed description of the product" 
                                              value={fixFormData.description || ''} 
                                              onChange={e => setFixFormData({...fixFormData, description: e.target.value})}
                                            />
                                          </div>
                                        )}

                                        {issue.code === 'SCH001' && (
                                          <div className="space-y-2">
                                            <Label className="dark:text-gray-300">Category ID</Label>
                                            <Input 
                                              placeholder="e.g. Grocery" 
                                              value={fixFormData.category_id || ''} 
                                              onChange={e => setFixFormData({...fixFormData, category_id: e.target.value})}
                                            />
                                          </div>
                                        )}
                                        
                                        <div className="mt-4 flex justify-end">
                                          <Button 
                                            size="sm" 
                                            onClick={() => handleManualFixSubmit(issue)}
                                            disabled={isFixSaving}
                                            className="bg-blue-600 hover:bg-blue-700 text-white"
                                          >
                                            {isFixSaving ? <RefreshCw className="h-3 w-3 mr-2 animate-spin" /> : <Save className="h-3 w-3 mr-2" />}
                                            Save & Apply Fix
                                          </Button>
                                        </div>
                                      </div>
                                   )}
`;

content = content.replace(buttonsSection, newButtonsSection);

fs.writeFileSync(filePath, content);
console.log("Successfully added inline fix UI");
