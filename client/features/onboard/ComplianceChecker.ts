export type ComplianceIssue = { code: string; message: string; severity: "error" | "warning" };
export type ComplianceReport = { pass: boolean; issues: ComplianceIssue[] };

export function checkONDCCompliance(payload: Record<string, any>): ComplianceReport {
  const issues: ComplianceIssue[] = [];

  if (!payload.gstin || !/^[0-9A-Z]{15}$/.test(payload.gstin)) {
    issues.push({ code: "ID.GSTIN", message: "Valid GSTIN is required (15 chars alphanumeric)", severity: "error" });
  }
  if (!payload.pan || !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(payload.pan)) {
    issues.push({ code: "ID.PAN", message: "Valid PAN is required", severity: "error" });
  }
  if (!payload.name || String(payload.name).length < 3) {
    issues.push({ code: "PROFILE.NAME", message: "Business name must be at least 3 characters", severity: "warning" });
  }
  if (!payload.callbackUrl || !/^https?:\/\//.test(payload.callbackUrl)) {
    issues.push({ code: "API.CALLBACK", message: "Public HTTPS callback URL is required", severity: "error" });
  }
  if (!payload.supportEmail || !/^[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}$/.test(payload.supportEmail)) {
    issues.push({ code: "SUPPORT.EMAIL", message: "Support email must be valid", severity: "warning" });
  }

  return { pass: issues.every((i) => i.severity !== "error"), issues };
}
