import { UserProfile as ClerkUserProfile } from "@clerk/clerk-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../components/ui/card";

export default function UserProfile() {
  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-gray-900">
      <div className="container mx-auto py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">User Profile</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            Manage your account settings and preferences
          </p>
        </div>

        <Card className="max-w-4xl mx-auto">
          <CardHeader>
            <CardTitle>Account Settings</CardTitle>
            <CardDescription>
              Update your profile information, email, and password
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex justify-center">
              <ClerkUserProfile
                appearance={{
                  elements: {
                    rootBox: "w-full",
                    card: "shadow-xl border border-purple-200 dark:border-purple-800",
                    headerTitle: "text-purple-600 dark:text-purple-400",
                    headerSubtitle: "text-gray-600 dark:text-gray-400",
                    formButtonPrimary: "bg-purple-600 hover:bg-purple-700 text-white",
                    footerActionLink: "text-purple-600 hover:text-purple-700 dark:text-purple-400",
                    formFieldInput: "border-purple-200 focus:border-purple-500 dark:border-purple-800",
                    formFieldLabel: "text-gray-700 dark:text-gray-300",
                  },
                  variables: {
                    colorPrimary: "#9333ea",
                    colorBackground: "#ffffff",
                    colorInputBackground: "#ffffff",
                    colorInputText: "#000000",
                  },
                }}
              />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
