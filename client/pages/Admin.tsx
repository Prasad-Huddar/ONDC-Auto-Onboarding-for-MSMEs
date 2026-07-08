import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { Badge } from "@/components/ui/badge";

export default function Admin() {
  const { user, signOut } = useAuth();
  const [stats, setStats] = useState({ documents: 0, products: 0, compliancePassRate: 0.8 });

  useEffect(() => {
    const products = JSON.parse(localStorage.getItem("catalog.preview") || "[]");
    const docs = JSON.parse(localStorage.getItem("docs.extracted") || "[]");
    const pass = Number(localStorage.getItem("compliance.pass.rate") || "0.8");
    setStats({ documents: docs.length, products: products.length, compliancePassRate: pass });
  }, []);

  const kpis = useMemo(() => ([
    { label: "Documents processed", value: String(stats.documents) },
    { label: "Products generated", value: String(stats.products) },
    { label: "Compliance pass", value: `${Math.round(stats.compliancePassRate * 100)}%` },
  ]), [stats]);

  return (
    <div className="container mx-auto py-10">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Admin Dashboard</h1>
          <p className="text-muted-foreground">Welcome, {user?.email}</p>
        </div>
        <Button variant="secondary" onClick={signOut}>Sign out</Button>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {kpis.map((k) => (
          <Card key={k.label}>
            <CardHeader>
              <CardTitle className="text-sm text-muted-foreground">{k.label}</CardTitle>
              <CardDescription className="text-3xl font-bold text-foreground">{k.value}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-6 mt-6">
        <Card>
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
            <CardDescription>Auditable events</CardDescription>
          </CardHeader>
          <CardContent className="text-sm space-y-2">
            <div className="flex items-center justify-between"><span>OCR extraction</span><Badge>OK</Badge></div>
            <div className="flex items-center justify-between"><span>Catalog generated</span><Badge>OK</Badge></div>
            <div className="flex items-center justify-between"><span>Compliance check</span><Badge>PASS</Badge></div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Next steps</CardTitle>
            <CardDescription>Connect production services</CardDescription>
          </CardHeader>
          <CardContent className="text-sm space-y-2">
            <div>• Connect to Supabase for auth and storage</div>
            <div>• Connect to Neon + Prisma for catalogs DB</div>
            <div>• Connect Sentry for monitoring</div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
