import Link from "next/link";
import { useRouter } from "next/router";
import { ReactNode, useContext, useState } from "react";
import { QueryClientContext } from "@tanstack/react-query";
import {
  Bell,
  ClipboardList,
  Eye,
  HeartPulse,
  LogOut,
  Menu,
  Pill,
  ScanFace,
  Send,
  Settings,
  Smile,
  Stethoscope,
  Users,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";
import { paths } from "@/utils/paths";
import SabaiLogo from "@/components/SabaiLogo";
import VillageSelector from "@/components/VillageSelector";
import PatientSearch from "@/components/layouts/PatientSearch";
import { usePatientSearchLink } from "@/hooks/usePatientSearchLink";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

interface NavItem {
  name: string;
  href: string;
  icon: LucideIcon;
  /** Other routes this entry stands for (Stock covers brands and ingredients). */
  alsoActiveOn?: string[];
}

/** The sidebar, grouped by where the work happens in the clinic. */
export const navGroups: { label: string; items: NavItem[] }[] = [
  {
    label: "Patients",
    items: [
      { name: "Scan face", href: paths.scanFace(), icon: ScanFace },
      { name: "Patients", href: paths.patient(), icon: Users },
    ],
  },
  {
    label: "Stations",
    items: [
      { name: "Vitals", href: paths.vitals(), icon: HeartPulse },
      { name: "Vision", href: paths.vision(), icon: Eye },
      { name: "Consults", href: paths.consults(), icon: Stethoscope },
      { name: "Dental", href: paths.dental(), icon: Smile },
    ],
  },
  {
    label: "Pharmacy",
    items: [
      { name: "Orders", href: paths.orders(), icon: ClipboardList },
      {
        name: "Stock",
        href: paths.medicationStock(),
        icon: Pill,
        alsoActiveOn: [
          paths.medicationBrands(),
          paths.medicationActiveIngredients(),
        ],
      },
    ],
  },
  {
    label: "Referrals",
    items: [{ name: "Referrals", href: paths.referrals(), icon: Send }],
  },
  {
    label: "Admin",
    items: [
      { name: "Notifications", href: paths.notifications(), icon: Bell },
      { name: "Settings", href: paths.settings(), icon: Settings },
    ],
  },
];

function isActive(pathname: string, item: NavItem) {
  return [item.href, ...(item.alsoActiveOn ?? [])].some(
    (href) => pathname === href || pathname.startsWith(`${href}/`),
  );
}

function Brand() {
  return (
    <Link
      href={paths.patient()}
      className="flex h-12 shrink-0 items-center gap-2 bg-chrome px-3 text-white"
    >
      <SabaiLogo />
      <span className="text-base font-bold">Project Sa&apos;bai</span>
    </Link>
  );
}

/**
 * App shell: a navy app bar (menu, patient search, village) over the page,
 * with the grouped navigation as a fixed sidebar on laptops and a sheet on
 * phones and tablets.
 */
export default function SidebarLayout({ children }: { children: ReactNode }) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const { getPatientLink, placeholder } = usePatientSearchLink();

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only z-[60] bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to main content
      </a>
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-border bg-[#f7f9fc] lg:flex">
        <Brand />
        <SidebarNav />
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-[var(--app-header-h)] items-center gap-2 bg-chrome px-2 text-chrome-foreground shadow-sm sm:px-3">
          <Sheet open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                aria-expanded={mobileSidebarOpen}
                aria-controls="mobile-sidebar-menu"
                className="flex size-9 shrink-0 items-center justify-center hover:bg-chrome-hover lg:hidden touch:size-11"
              >
                <Menu aria-hidden className="size-5" />
                <span className="sr-only">Open navigation menu</span>
              </button>
            </SheetTrigger>
            <SheetContent
              side="left"
              id="mobile-sidebar-menu"
              data-testid="mobile-sidebar-menu"
              className="w-72 gap-0 bg-[#f7f9fc] p-0"
            >
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <SheetDescription className="sr-only">
                Main navigation
              </SheetDescription>
              <Brand />
              <SidebarNav onNavigate={() => setMobileSidebarOpen(false)} />
            </SheetContent>
          </Sheet>
          <PatientSearch
            className="max-w-xl flex-1"
            getPatientLink={getPatientLink}
            placeholder={placeholder}
          />
          <div className="ml-auto shrink-0">
            <VillageSelector />
          </div>
        </header>
        <main
          id="main"
          tabIndex={-1}
          className="min-w-0 flex-1 px-3 py-3 outline-none sm:px-4"
        >
          {children}
        </main>
      </div>
    </div>
  );
}

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const router = useRouter();
  // Unlike useQueryClient(), doesn't throw without a provider (e.g. in tests).
  const queryClient = useContext(QueryClientContext);

  const handleSignOut = async () => {
    // Imported on demand to keep Supabase out of the initial bundle.
    const { supabase } = await import("@/lib/supabaseClient");
    await supabase.auth.signOut();
    // Devices are shared: don't leave the previous user's PHI in the cache.
    queryClient?.clear();
    router.push(paths.login());
  };

  return (
    <nav
      aria-label="Main"
      className="flex flex-1 flex-col overflow-y-auto py-2"
    >
      <div className="flex flex-1 flex-col gap-3">
        {navGroups.map((group) => (
          <div key={group.label}>
            <p className="px-3 pb-0.5 text-xs font-semibold text-muted-foreground">
              {group.label}
            </p>
            <ul>
              {group.items.map((item) => {
                const selected = isActive(router.pathname, item);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      // Don't fetch every route bundle on first paint; hover still does.
                      prefetch={false}
                      aria-current={selected ? "page" : undefined}
                      className={cn(
                        "flex h-9 items-center gap-2.5 border-l-[3px] border-transparent px-3 text-sm text-foreground hover:bg-accent touch:h-11",
                        selected &&
                          "border-primary bg-accent font-semibold text-accent-foreground",
                      )}
                    >
                      <item.icon
                        aria-hidden
                        className={cn(
                          "size-4 shrink-0 text-muted-foreground",
                          selected && "text-accent-foreground",
                        )}
                      />
                      {item.name}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <button
        type="button"
        className="mt-3 flex h-9 items-center gap-2.5 border-t border-border px-3 pt-1 text-sm text-muted-foreground hover:bg-accent hover:text-foreground touch:h-11"
        onClick={handleSignOut}
      >
        <LogOut aria-hidden className="size-4 shrink-0" />
        Sign out
      </button>
    </nav>
  );
}
