// Helper to get auth headers for API calls
// This is used in components that need to make authenticated API requests
export async function getAuthHeaders(getToken?: () => Promise<string | null>, userId?: string | null) {
  const headers: Record<string, string> = {};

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

