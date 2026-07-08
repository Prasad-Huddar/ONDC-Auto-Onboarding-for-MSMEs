import { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';

interface DataPersistenceContextType {
  businessDocuments: any[];
  productCatalog: any[];
  taxonomyMappings: any[];
  bppConfig: any | null;
  complianceData: any | null;
  refreshAllData: () => Promise<void>;
  isLoading: boolean;
}

const DataPersistenceContext = createContext<DataPersistenceContextType | null>(null);

export function DataPersistenceProvider({ children }: { children: React.ReactNode }) {
  const { userId } = useAuth();
  const [businessDocuments, setBusinessDocuments] = useState<any[]>([]);
  const [productCatalog, setProductCatalog] = useState<any[]>([]);
  const [taxonomyMappings, setTaxonomyMappings] = useState<any[]>([]);
  const [bppConfig, setBppConfig] = useState<any | null>(null);
  const [complianceData, setComplianceData] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const refreshAllData = async () => {
    if (!userId) return;
    
    setIsLoading(true);
    
    try {
      // Fetch all data from database in parallel
      const [docsRes, productsRes, taxonomyRes, bppRes, complianceRes] = await Promise.all([
        fetch(`/api/documents?userId=${userId}`, {
          headers: { 'X-User-Id': userId }
        }),
        fetch(`/api/products?userId=${userId}`, {
          headers: { 'X-User-Id': userId }
        }),
        fetch(`/api/taxonomy/mappings?userId=${userId}`, {
          headers: { 'X-User-Id': userId }
        }),
        fetch(`/api/bpp/config?userId=${userId}`, {
          headers: { 'X-User-Id': userId }
        }),
        fetch(`/api/compliance/latest?userId=${userId}`, {
          headers: { 'X-User-Id': userId }
        })
      ]);
      
      // Update state with fetched data
      if (docsRes.ok) {
        const docs = await docsRes.json();
        setBusinessDocuments(Array.isArray(docs) ? docs : []);
      }
      
      if (productsRes.ok) {
        const products = await productsRes.json();
        setProductCatalog(Array.isArray(products) ? products : []);
      }
      
      if (taxonomyRes.ok) {
        const mappings = await taxonomyRes.json();
        setTaxonomyMappings(Array.isArray(mappings) ? mappings : []);
      }
      
      if (bppRes.ok) {
        const config = await bppRes.json();
        setBppConfig(config.config || null);
      }
      
      if (complianceRes.ok) {
        const compliance = await complianceRes.json();
        setComplianceData(compliance || null);
      }
      
    } catch (error) {
      console.error('Failed to refresh data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Refresh data when user changes
  useEffect(() => {
    if (userId) {
      refreshAllData();
    }
  }, [userId]);

  return (
    <DataPersistenceContext.Provider value={{
      businessDocuments,
      productCatalog,
      taxonomyMappings,
      bppConfig,
      complianceData,
      refreshAllData,
      isLoading
    }}>
      {children}
    </DataPersistenceContext.Provider>
  );
}

export function useDataPersistence() {
  const context = useContext(DataPersistenceContext);
  if (!context) {
    throw new Error('useDataPersistence must be used within DataPersistenceProvider');
  }
  return context;
}