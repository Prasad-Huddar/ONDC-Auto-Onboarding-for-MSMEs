import React, { createContext, useContext } from "react";
import { useUser, useAuth as useClerkAuth, useClerk } from "@clerk/clerk-react";

interface AuthContextValue {
  user: any;
  isLoaded: boolean;
  isSignedIn: boolean;
  signOut: () => Promise<void>;
  userId: string;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Check if Clerk is available (has publishable key)
  const clerkKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
  const clerkEnabled = clerkKey && clerkKey !== 'pk_test_placeholder_key';

  if (!clerkEnabled) {
    // Development mode without Clerk
    const value: AuthContextValue = {
      user: null,
      isLoaded: true,
      isSignedIn: false,
      signOut: async () => {},
      userId: 'anonymous', // Use 'anonymous' instead of null for API compatibility
    };
    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
  }

  // Production mode with Clerk
  const { user, isLoaded } = useUser();
  const { isSignedIn, userId } = useClerkAuth();
  const { signOut: clerkSignOut } = useClerk();

  const signOut = async () => {
    await clerkSignOut();
  };

  const value: AuthContextValue = {
    user,
    isLoaded,
    isSignedIn: isSignedIn || false,
    signOut,
    userId: userId || 'anonymous', // Ensure userId is never undefined
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
