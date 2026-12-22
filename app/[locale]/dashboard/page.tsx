"use client";

import { AppSidebar } from "@/components/dashboard/Sidebar";
import { StatsCard } from "@/components/dashboard/StatsCard";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { NavDash } from "@/components/dashboard/NavDash";
import WelcomeHorohouse from "@/components/dashboard/WelcomeHoroHouse";
import { useAuth } from "@/contexts/AuthContext";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import AgentRole from "./roles/AgentRole";
import UserRole from "./roles/UserRole";
import AdminRole from "./roles/AdminRole";
import LandlordRole from "./roles/LandlordRole";
import HostRole from "./roles/HostRole";
import StudentRole from "./roles/StudentRole";

import { useUserRole } from "@/hooks/useUserRole";
import { useDashboardStats } from "@/hooks/useDashboardStats";
import { useDashboardProperties } from "@/hooks/useDashboardProperties";
import { useStatsCardConfig } from "@/hooks/useStatsCardConfig";

// ── Charts — all role-aware internally, safe to render for every role ─────────
import { PropertyRentChart } from "@/components/dashboard/PropertyRent";
import { PropertySaleChart } from "@/components/dashboard/PropertySold";
import { RentalIncomeChart } from "@/components/dashboard/RentalIncomeChart";
import { OccupancyRateChart } from "@/components/dashboard/OccupancyRateChart";

// ── Other dashboard widgets ───────────────────────────────────────────────────
import { PropertyPriceTrends } from "@/components/dashboard/PropertyPriceTrends";
import { UpcomingTours } from "@/components/dashboard/UpcomingTours";
import TransactionList from "@/components/dashboard/transactions";
import { MyLeaseCard } from "@/components/dashboard/MyLeaseCard";
import { apiClient } from "@/lib/api";

const Index = () => {
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [sortBy, setSortBy] = useState("recent");

  // Redirect users with incomplete onboarding to Google onboarding flow
  useEffect(() => {
    if (!authLoading && user) {
      if (user.onboardingStatus && user.onboardingStatus !== 'completed') {
        router.replace('/onboarding/google');
      }
    }
  }, [authLoading, user, router]);

  const {
    role,
    isAgent,
    isAdmin,
    isAgentOnly,
    isLandlord,
    isLandlordOnly,
    isStudent,
  } = useUserRole();

  // @ts-ignore - existing hooks lack strict 'host' typing
  const { stats, statsTrend, loading: loadingStats } = useDashboardStats(role);
  const {
    properties,
    loading: loadingProperties,
    refetch: handlePropertyUpdate,
  } = useDashboardProperties(isAgent, sortBy);

  // Fetch lease info — only for regular users (not agent-only, admin, landlord-only, student)
  const [leaseInfo, setLeaseInfo] = useState<any>(null);

  useEffect(() => {
    const fetchLease = async () => {
      if (isAgentOnly || isAdmin || isLandlordOnly || isStudent) return;
      try {
        const data = await apiClient.getMyLeaseInfo();
        if (data?.leases?.length > 0) {
          setLeaseInfo(data.leases[0]);
        }
      } catch {
        // non-critical — lease card is optional
      }
    };
    fetchLease();
  }, [isAgentOnly, isAdmin, isLandlordOnly, isStudent]);

  // @ts-ignore - allows 'host' to fall through cleanly
  const statsCards = useStatsCardConfig(role, stats, statsTrend);

  // ── Auth loading spinner ────────────────────────────────────────────────────
  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50/50">
        <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mb-4" />
        <p className="text-sm font-medium text-gray-500 animate-pulse">Loading workspace...</p>
      </div>
    );
  }

  // ── Student — completely separate layout ───────────────────────────────────
  if (isStudent) {
    return (
      <SidebarProvider>
        <div className="flex min-h-screen w-full">
          <AppSidebar />
          <SidebarInset>
            <NavDash />
            <main className="flex-1 bg-gray-50">
              <div className="lg:p-6 space-y-6 p-4">
                <WelcomeHorohouse />
                <StudentRole router={router} />
              </div>
            </main>
          </SidebarInset>
        </div>
      </SidebarProvider>
    );
  }

  // ── Chart section — which pair to show per role ─────────────────────────────
  //
  // Admin / Agent  → booking performance (PropertySaleChart) + type breakdown (PropertyRentChart)
  // Landlord       → income (RentalIncomeChart) + occupancy (OccupancyRateChart)
  // User (default) → lease card (if any) + price trends + upcoming tours
  //                  BUT also show RentalIncomeChart (spend) + OccupancyRateChart (engagement)
  //                  in a second row below so users see their activity too
  //
  // User (default) → lease card (if any) + price trends + upcoming tours
  //                  BUT also hide everything for hosts, because HostRole has its own UI
  //
  const isHostOnly = role === 'host';
  const showAdminAgentCharts = isAgentOnly || isAdmin;
  const showLandlordCharts   = isLandlordOnly;
  const showUserCharts       = !showAdminAgentCharts && !showLandlordCharts && !isHostOnly;

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <AppSidebar />
        <SidebarInset>
          <NavDash />

          <main className="flex-1 bg-gray-50">
            <div className="lg:p-6 space-y-6 p-4">

              {/* Welcome */}
              <WelcomeHorohouse />

              {/* Stats Cards (Hidden for Host natively since HostRole wraps its own StatsRow) */}
              {!isHostOnly && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {loadingStats
                    ? Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="h-32 bg-muted animate-pulse rounded-lg" />
                      ))
                    : statsCards.map((card, index) => (
                        <StatsCard key={index} {...card} />
                      ))}
                </div>
              )}

              {/* ── Charts ──────────────────────────────────────────────────── */}

              {/* Admin / Agent: booking volume + property-type demand */}
              {showAdminAgentCharts && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <PropertySaleChart />
                  <PropertyRentChart />
                </div>
              )}

              {/* Landlord: rental income (collected vs expected) + occupancy */}
              {showLandlordCharts && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <RentalIncomeChart />
                  <OccupancyRateChart />
                </div>
              )}

              {/* User: lease card + price trends + tours */}
              {showUserCharts && (
                <>
                  {leaseInfo && (
                    <div>
                      <MyLeaseCard lease={leaseInfo} />
                    </div>
                  )}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <PropertyPriceTrends />
                    <UpcomingTours />
                  </div>
                  {/* User activity charts: booking spend + engagement */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <RentalIncomeChart />
                    <OccupancyRateChart />
                  </div>
                </>
              )}

              {/* ── Role Dashboards ────────────────────────────────────────── */}
              <div className="mt-8">
                {isAdmin ? (
                  <AdminRole
                    properties={properties}
                    loadingProperties={loadingProperties}
                    sortBy={sortBy}
                    setSortBy={setSortBy}
                    handlePropertyUpdate={handlePropertyUpdate}
                    router={router}
                  />
                ) : isAgentOnly ? (
                  <AgentRole
                    properties={properties}
                    loadingProperties={loadingProperties}
                    sortBy={sortBy}
                    setSortBy={setSortBy}
                    handlePropertyUpdate={handlePropertyUpdate}
                    router={router}
                  />
                ) : isLandlordOnly ? (
                  <LandlordRole
                    properties={properties}
                    loadingProperties={loadingProperties}
                    sortBy={sortBy}
                    setSortBy={setSortBy}
                    handlePropertyUpdate={handlePropertyUpdate}
                    router={router}
                  />
                ) : role === "host" ? (
                  <HostRole
                    properties={properties}
                    loadingProperties={loadingProperties}
                    sortBy={sortBy}
                    setSortBy={setSortBy}
                    handlePropertyUpdate={handlePropertyUpdate}
                    router={router}
                  />
                ) : (
                  <UserRole
                    properties={properties}
                    loadingProperties={loadingProperties}
                    handlePropertyUpdate={handlePropertyUpdate}
                    router={router}
                  />
                )}
              </div>

              {/* Transactions — all roles */}
              <TransactionList />

            </div>
          </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
};

export default Index;