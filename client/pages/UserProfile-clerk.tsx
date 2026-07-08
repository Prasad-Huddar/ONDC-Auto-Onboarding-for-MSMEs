import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { UserProfile as ClerkUserProfile } from '@clerk/clerk-react';
import {
  User,
  Mail,
  CheckCircle,
  Calendar,
  Star,
  Shield,
  Settings,
  CreditCard,
  Bell,
  Building
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useUser } from '@clerk/clerk-react';
import { useNavigate } from 'react-router-dom';

export default function UserProfile() {
  const { user, isLoaded } = useUser();
  const navigate = useNavigate();

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-[#f8fafc] dark:bg-gray-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600"></div>
      </div>
    );
  }

  if (!user) {
    navigate('/login');
    return null;
  }

  const onboardingCompleted = user.publicMetadata?.onboardingCompleted as boolean;
  const businessName = (user.publicMetadata?.businessName as string) || 'Not specified';
  const gstin = (user.publicMetadata?.gstin as string) || 'Not specified';
  const onboardedAt = user.publicMetadata?.onboardedAt as string;

  const quickActions = [
    {
      title: 'Account Settings',
      description: 'Manage your account preferences',
      icon: Settings,
      action: () => navigate('/settings'),
      color: 'bg-[#3b82f6]'
    },
    {
      title: 'Billing & Subscription',
      description: 'View your billing information',
      icon: CreditCard,
      action: () => { },
      color: 'bg-[#22c55e]'
    },
    {
      title: 'Notifications',
      description: 'Configure notification preferences',
      icon: Bell,
      action: () => navigate('/settings'),
      color: 'bg-[#a855f7]'
    },
    {
      title: 'Business Dashboard',
      description: 'View your ONDC business metrics',
      icon: Building,
      action: () => navigate('/admin'),
      color: 'bg-[#f97316]'
    }
  ];

  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-gray-900">
      <div className="container mx-auto py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">My Profile</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">
            Manage your account settings and personal information.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Profile Overview */}
          <div className="lg:col-span-1">
            <Card className="backdrop-blur-md bg-white/80 dark:bg-gray-800/80 border-white/20 sticky top-8 shadow-xl">
              <CardContent className="p-6">
                <div className="text-center">
                  <div className="w-24 h-24 rounded-full mx-auto mb-4 overflow-hidden bg-[#ef4444] flex items-center justify-center shadow-lg">
                    {user.imageUrl ? (
                      <img src={user.imageUrl} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-2xl font-bold text-white">
                        {(user.firstName as string)?.[0]}{(user.lastName as string)?.[0] || (user.emailAddresses[0]?.emailAddress as string)?.[0].toUpperCase()}
                      </span>
                    )}
                  </div>

                  <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                    {user.firstName} {user.lastName || ''}
                  </h2>
                  <p className="text-gray-600 dark:text-gray-400 mb-2 text-sm">{user.emailAddresses[0]?.emailAddress}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-500 mb-4">{businessName}</p>

                  <div className="flex items-center justify-center gap-2 mb-4">
                    <Badge
                      variant={onboardingCompleted ? 'default' : 'secondary'}
                      className={onboardingCompleted ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' : 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200'}
                    >
                      {onboardingCompleted && <CheckCircle className="h-3 w-3 mr-1" />}
                      {onboardingCompleted ? 'ONDC Ready' : 'Pending Onboarding'}
                    </Badge>
                  </div>

                  <div className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                    <div className="flex items-center justify-center gap-2">
                      <Calendar className="h-4 w-4" />
                      <span>Member since {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'}</span>
                    </div>
                    {onboardedAt && (
                      <div className="flex items-center justify-center gap-2">
                        <Star className="h-4 w-4" />
                        <span>Onboarded {new Date(onboardedAt).toLocaleDateString()}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-center gap-2">
                      <Shield className="h-4 w-4" />
                      <span>GSTIN: {gstin}</span>
                    </div>
                  </div>

                  {!onboardingCompleted && (
                    <div className="mt-4">
                      <Button
                        onClick={() => navigate('/onboard')}
                        className="w-full bg-[#dc2626] hover:bg-[#b91c1c]"
                        size="sm"
                      >
                        Complete Onboarding
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Clerk User Profile Component */}
            <Card className="backdrop-blur-md bg-white/80 dark:bg-gray-800/80 border-white/20 shadow-xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-5 w-5" />
                  Account Settings
                </CardTitle>
                <CardDescription>
                  Manage your personal information, security settings, and preferences.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="clerk-profile-wrapper">
                  <ClerkUserProfile
                    appearance={{
                      elements: {
                        rootBox: "w-full",
                        card: "shadow-none border-none bg-transparent",
                        navbar: "hidden",
                        pageScrollBox: "p-0",
                        formButtonPrimary: "bg-[#dc2626] hover:bg-[#b91c1c]",
                        formButtonSecondary: "border-gray-300 hover:bg-gray-50 dark:border-gray-600 dark:hover:bg-gray-800",
                        profileSectionTitle: "text-lg font-semibold text-gray-900 dark:text-white",
                        profileSectionContent: "mt-4",
                        formFieldLabel: "text-sm font-medium text-gray-700 dark:text-gray-300",
                        formFieldInput: "border-gray-300 focus:border-red-500 focus:ring-red-500 dark:border-gray-600 dark:bg-gray-700",
                      }
                    }}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Quick Actions */}
            <Card className="backdrop-blur-md bg-white/80 dark:bg-gray-800/80 border-white/20 shadow-xl">
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
                <CardDescription>
                  Shortcuts to common tasks and settings.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {quickActions.map((action, index) => {
                    const Icon = action.icon;
                    return (
                      <motion.div
                        key={action.title}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.1 }}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                      >
                        <Button
                          variant="outline"
                          className="h-auto p-4 flex flex-col items-start gap-3 hover:shadow-lg transition-all duration-200 w-full"
                          onClick={action.action}
                        >
                          <div className={"w-10 h-10 rounded-lg " + action.color + " flex items-center justify-center text-white shadow-lg"}>
                            <Icon className="h-5 w-5" />
                          </div>
                          <div className="text-left">
                            <div className="font-semibold text-gray-900 dark:text-white">{action.title}</div>
                            <div className="text-sm text-gray-600 dark:text-gray-400">{action.description}</div>
                          </div>
                        </Button>
                      </motion.div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
