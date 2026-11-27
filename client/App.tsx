import "./global.css";

import { Suspense, lazy } from "react";
import { Toaster } from "./components/ui/toaster";
import { createRoot } from "react-dom/client";
import { Toaster as Sonner } from "./components/ui/sonner";
import { TooltipProvider } from "./components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ClerkProvider, SignedIn, SignedOut, RedirectToSignIn } from "@clerk/clerk-react";

// Lazy load all components for better performance
const Index = lazy(() => import("./pages/Index"));
const About = lazy(() => import("./pages/About"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Login = lazy(() => import("./pages/Login"));
const Signup = lazy(() => import("./pages/Signup"));
const BusinessDocuments = lazy(() => import("./pages/BusinessDocuments"));
const ProductCatalog = lazy(() => import("./pages/ProductCatalog"));
const ComplianceCheck = lazy(() => import("./pages/ComplianceCheck"));
const Deployment = lazy(() => import("./pages/Deployment"));
const APITesting = lazy(() => import("./pages/APITesting"));
const GuidedSetup = lazy(() => import("./pages/GuidedSetup"));
const UserProfile = lazy(() => import("./pages/UserProfile"));
const Settings = lazy(() => import("./pages/Settings"));
const Analytics = lazy(() => import("./pages/Analytics"));
const OrderManagement = lazy(() => import("./pages/OrderManagement"));
const BPPConfiguration = lazy(() => import("./pages/BPPConfiguration"));
const BPPResponseViewer = lazy(() => import("./pages/BPPResponseViewer"));
const TaxonomyMapping = lazy(() => import("./pages/TaxonomyMapping"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Support = lazy(() => import("./pages/Support"));
const Terms = lazy(() => import("./pages/Terms"));
const HowItWorks = lazy(() => import("./pages/HowItWorks"));
const FAQs = lazy(() => import("./pages/FAQs"));
const Accessibility = lazy(() => import("./pages/Accessibility"));
const AppLayout = lazy(() => import("./components/layout/AppLayout"));
const ErrorBoundary = lazy(() => import("./components/ErrorBoundary"));
import { AuthProvider } from "./context/AuthContext";
import { NotificationProvider } from "./context/NotificationContext";
import { SettingsProvider } from "./context/SettingsContext";
import { WorkflowProvider } from "./context/WorkflowContext";
import { LanguageProvider } from "./context/LanguageContext";
import { DataPersistenceProvider } from "./context/DataPersistenceContext";

// Get Clerk publishable key from environment
const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

if (!clerkPublishableKey) {
  console.warn("Missing VITE_CLERK_PUBLISHABLE_KEY. Please add it to your .env file.");
}

function ProtectedRoute({ children }: { children: JSX.Element }) {
  return (
    <>
      <SignedIn>{children}</SignedIn>
      <SignedOut>
        <RedirectToSignIn />
      </SignedOut>
    </>
  );
}


const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 10 * 60 * 1000, // 10 minutes (formerly cacheTime)
      refetchOnWindowFocus: false,
      retry: 1,
    },
    mutations: {
      retry: 1,
    },
  },
});

const App = () => {
  // App content
  const AppContent = () => (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <LanguageProvider>
          <SettingsProvider>
            <NotificationProvider>
              <WorkflowProvider>
                <AuthProvider>
                  <DataPersistenceProvider>
                    <BrowserRouter>
                      <ErrorBoundary>
                        <Suspense fallback={
                          <div className="min-h-screen flex items-center justify-center bg-purple-50 dark:bg-gray-900">
                            <div className="text-center">
                              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
                              <p className="text-purple-600 dark:text-purple-400 font-medium">Loading...</p>
                            </div>
                          </div>
                        }>
                          <Routes>
                            <Route element={<AppLayout />}>
                              <Route path="/" element={<Index />} />
                              <Route path="/dashboard" element={<ProtectedRoute children={<Dashboard />} />} />
                              <Route path="/about" element={<About />} />
                              <Route path="/sign-in/*" element={<Login />} />
                              <Route path="/sign-up/*" element={<Signup />} />
                              <Route path="/guided-setup" element={<ProtectedRoute children={<GuidedSetup />} />} />
                              <Route path="/business-documents" element={<ProtectedRoute children={<BusinessDocuments />} />} />
                              <Route path="/product-catalog" element={<ProtectedRoute children={<ProductCatalog />} />} />
                              <Route path="/compliance-check" element={<ProtectedRoute children={<ComplianceCheck />} />} />
                              <Route path="/deployment" element={<ProtectedRoute children={<Deployment />} />} />
                              <Route path="/api-testing" element={<ProtectedRoute children={<APITesting />} />} />
                              <Route path="/bpp-config" element={<ProtectedRoute children={<BPPConfiguration />} />} />
                              <Route path="/bpp-response-viewer" element={<ProtectedRoute children={<BPPResponseViewer />} />} />
                              <Route path="/taxonomy-mapping" element={<ProtectedRoute children={<TaxonomyMapping />} />} />
                              <Route path="/profile" element={<ProtectedRoute children={<UserProfile />} />} />
                              <Route path="/settings" element={<ProtectedRoute children={<Settings />} />} />
                              <Route path="/analytics" element={<ProtectedRoute children={<Analytics />} />} />
                              <Route path="/orders" element={<ProtectedRoute children={<OrderManagement />} />} />
                              <Route path="/privacy" element={<Privacy />} />
                              <Route path="/support" element={<Support />} />
                              <Route path="/terms" element={<Terms />} />
                              <Route path="/how-it-works" element={<HowItWorks />} />
                              <Route path="/demo-walkthrough" element={<HowItWorks />} />
                              <Route path="/faqs" element={<FAQs />} />
                              <Route path="/accessibility" element={<Accessibility />} />
                            </Route>
                            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                            <Route path="*" element={<NotFound />} />
                          </Routes>
                        </Suspense>
                      </ErrorBoundary>
                    </BrowserRouter>
                  </DataPersistenceProvider>
                </AuthProvider>
              </WorkflowProvider>
            </NotificationProvider>
          </SettingsProvider>
        </LanguageProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );

  // If we have a valid Clerk key, wrap with ClerkProvider
  if (clerkPublishableKey && clerkPublishableKey !== 'pk_test_placeholder_key') {
    return (
      <ClerkProvider publishableKey={clerkPublishableKey}>
        <AppContent />
      </ClerkProvider>
    );
  }

  // Otherwise, render without Clerk
  return <AppContent />;
};

createRoot(document.getElementById("root")!).render(<App />);
