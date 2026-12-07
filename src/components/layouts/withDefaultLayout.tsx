import dynamic from "next/dynamic";
import { VillageCodeProvider } from "@/lib/context/VillageCodeContext";
import SidebarLayout from "./SidebarLayout";
import type { ReactNode } from "react";

// Pages don't need auth/realtime to render, so keep Supabase out of the
// first-load bundle.
const RealtimeNotifications = dynamic(
  () => import("@/components/RealtimeNotifications"),
  { ssr: false },
);

const withDefaultLayout = (page: ReactNode) => (
  <VillageCodeProvider>
    <SidebarLayout>{page}</SidebarLayout>
    <RealtimeNotifications />
  </VillageCodeProvider>
);

export default withDefaultLayout;
