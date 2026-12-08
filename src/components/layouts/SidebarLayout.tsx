import Link from "next/link";
import { useRouter } from "next/router";
import { ReactNode, useContext, useState } from "react";
import { AiOutlineSetting, AiOutlineUser } from "react-icons/ai";
import { BsEyeglasses } from "react-icons/bs";
import { MdMonitorHeart } from "react-icons/md";
import { FaStethoscope, FaTooth } from "react-icons/fa";
import { PiSignOutFill } from "react-icons/pi";
import { QueryClientContext } from "@tanstack/react-query";
import { IoMdMenu, IoMdNotificationsOutline } from "react-icons/io";
import { LuScanFace } from "react-icons/lu";
import { GiMedicines, GiNotebook } from "react-icons/gi";
import { HiOutlineArrowTrendingUp } from "react-icons/hi2";
import LogoTitle from "@/components/LogoTitle";
import { paths } from "@/utils/paths";
import SabaiLogo from "@/components/SabaiLogo";
import VillageSelector from "@/components/VillageSelector";
import { useClickOutside } from "@/hooks/useClickOutside";
import { getAppVersionLabel, getAppVersionTitle } from "@/lib/appVersion";
import { clsx } from "clsx";

interface SidebarLayoutProps {
  children: ReactNode;
}

const navigation = [
  { name: "Scan Face", href: paths.scanFace(), icon: LuScanFace },
  { name: "Patient", href: paths.patient(), icon: AiOutlineUser },
  { name: "Vitals", href: paths.vitals(), icon: MdMonitorHeart },
  { name: "Vision", href: paths.vision(), icon: BsEyeglasses },
  { name: "Dental", href: paths.dental(), icon: FaTooth },
  { name: "Consults", href: paths.consults(), icon: FaStethoscope },
  {
    name: "Referrals",
    href: paths.referrals(),
    icon: HiOutlineArrowTrendingUp,
  },
  {
    name: "Medication Stock",
    href: paths.medicationStock(),
    icon: GiMedicines,
  },
  {
    name: "Orders",
    href: paths.orders(),
    icon: GiNotebook,
  },
  {
    name: "Notifications",
    href: paths.notifications(),
    icon: IoMdNotificationsOutline,
  },
  {
    name: "Settings",
    href: paths.settings(),
    icon: AiOutlineSetting,
  },
];

export default function SidebarLayout({ children }: SidebarLayoutProps) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const dropdownRef = useClickOutside<HTMLDivElement>(() =>
    setMobileSidebarOpen(false),
  );

  return (
    <div className="flex h-screen flex-col lg:flex-row">
      {/* mobile sidebar */}
      <div className="lg:hidden relative" ref={dropdownRef}>
        <div className="grid grid-cols-[auto_1fr_auto] w-full items-center gap-2 p-2 bg-[var(--color-navbar)]">
          <SabaiLogo />
          <div className="flex min-w-0 justify-center">
            <VillageSelector />
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              aria-expanded={mobileSidebarOpen}
              aria-controls="mobile-sidebar-menu"
              className="group flex items-center gap-2 p-2 pl-4 rounded-md hover:cursor-pointer"
              onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
            >
              <IoMdMenu className="h-7 w-7 text-white" />
            </button>
          </div>
        </div>
        <div
          id="mobile-sidebar-menu"
          data-testid="mobile-sidebar-menu"
          className={clsx(
            "flex-col absolute z-2 w-full p-2 top-full max-h-[70dvh] overflow-y-auto bg-neutral-50 shadow-2xl",
            mobileSidebarOpen ? "flex" : "hidden",
          )}
        >
          {mobileSidebarOpen && (
            <SidebarNavButtons onNavigate={() => setMobileSidebarOpen(false)} />
          )}
        </div>
      </div>
      {/* desktop sidebar */}
      <div className="hidden lg:flex flex-col min-w-64 shrink-0 overflow-y-auto p-2 gap-6 bg-[var(--color-navbar)]">
        <LogoTitle className="m-2" />
        <div className="px-2">
          <VillageSelector />
        </div>
        <SidebarNavButtons />
      </div>
      {/* Main Content */}
      <main className="w-full overflow-y-auto bg-neutral-75">{children}</main>
    </div>
  );
}

interface SidebarNavButtonsProps {
  onNavigate?: () => void;
}

function SidebarNavButtons({ onNavigate }: SidebarNavButtonsProps) {
  const router = useRouter();
  // Same client as useQueryClient(), but optional: avoids throwing when the
  // layout is rendered in isolation (e.g. component tests) without a provider.
  const queryClient = useContext(QueryClientContext);

  const handleSignOut = async () => {
    // Load the Supabase browser client on demand so it stays out of the
    // initial page bundle; it is already cached after signing in.
    const { supabase } = await import("@/lib/supabaseClient");
    await supabase.auth.signOut();
    // Shared clinic devices: wipe cached PHI before the next user's session
    // can be served stale rows from the react-query cache.
    queryClient?.clear();
    router.push(paths.login());
  };

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col gap-2">
        {navigation.map((item) => {
          const selected =
            router.pathname === item.href ||
            router.pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.name}
              href={item.href}
              onClick={onNavigate}
              // Don't prefetch all 11 route bundles on first paint; hover
              // navigation still warms the chunk in the Pages Router.
              prefetch={false}
              className={clsx(
                "group flex items-center gap-2 p-2 pl-4 rounded-md hover:bg-secondary-75 hover:shadow-md",
                selected && "bg-secondary-50",
              )}
            >
              <item.icon className="h-5 w-5 text-gray-500 group-hover:text-gray-800" />
              <span className="text-gray-500 group-hover:text-gray-800">
                {item.name}
              </span>
            </Link>
          );
        })}
      </div>
      <button
        type="button"
        className="group flex items-center gap-2 p-4 rounded-md hover:cursor-pointer"
        onClick={handleSignOut}
      >
        <PiSignOutFill className="h-5 w-5 text-gray-500 group-hover:text-gray-800" />
        <span className="text-gray-500 group-hover:text-gray-800">
          Sign out
        </span>
      </button>
      <p
        className="px-4 pb-2 text-[10px] leading-none text-gray-400/70 select-all"
        title={getAppVersionTitle()}
        data-testid="app-version"
      >
        {getAppVersionLabel()}
      </p>
    </div>
  );
}
