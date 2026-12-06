import dynamic from "next/dynamic";
import { VillageCodeProvider } from "@/lib/context/VillageCodeContext";
import SidebarLayout from "./SidebarLayout";
import type { ReactNode } from "react";

// Loaded after hydration: auth/realtime are not needed to render a page, and
// shipping Supabase's browser client in the first-load bundle delays first
// paint for every route.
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
