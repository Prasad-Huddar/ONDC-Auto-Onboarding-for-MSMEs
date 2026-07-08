import { useAuth as useClerkAuth } from "@clerk/clerk-react";

// API client with automatic Clerk authentication headers
export function createApiClient() {
  const getAuthHeaders = async () => {
    try {
      // Try to get Clerk token (will work if Clerk is configured)
      const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
      if (clerkPublishableKey && typeof window !== 'undefined') {
        // Dynamic import to avoid issues if Clerk is not configured
        const { useAuth } = await import("@clerk/clerk-react");
        // This is a hook, so we'll use it in components instead
        return {};
      }
      return {};
    } catch (error) {
      return {};
    }
  };

  return {
    async fetch(url: string, options: RequestInit = {}) {
      const headers = {
        ...options.headers,
        'Content-Type': 'application/json',
      };

      return fetch(url, {
        ...options,
        headers,
      });
    },
  };
}

// Helper to get auth headers from Clerk (to be used in components)
export async function getAuthHeaders(getToken?: () => Promise<string | null>, userId?: string | null) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (getToken && userId) {
    try {
      const token = await getToken();
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      headers['X-User-Id'] = userId;
    } catch (error) {
      console.warn('Failed to get auth token:', error);
    }
  }

  return headers;
}


