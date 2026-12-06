import Link from "next/link";
import { useRouter } from "next/router";
import { ReactNode, useEffect, useRef, useState } from "react";
import { clsx } from "clsx";
import { supabase } from "@/lib/supabaseClient";
import { AiOutlineSetting, AiOutlineUser } from "react-icons/ai";
import { BsEyeglasses } from "react-icons/bs";
import { MdMonitorHeart } from "react-icons/md";
import { FaStethoscope, FaTooth } from "react-icons/fa";
import { FiChevronLeft, FiChevronRight } from "react-icons/fi";
import { PiSignOutFill } from "react-icons/pi";
import { IoMdMenu, IoMdNotificationsOutline } from "react-icons/io";
import { LuScanFace } from "react-icons/lu";
import { GiMedicines, GiNotebook } from "react-icons/gi";
import { HiOutlineArrowTrendingUp } from "react-icons/hi2";
import { Button } from "@/components/interactive/Button/Button";
import LogoTitle from "@/components/LogoTitle";
import { paths } from "@/utils/paths";
import SabaiLogo from "@/components/SabaiLogo";
import VillageSelector from "@/components/VillageSelector";
import { useClickOutside } from "@/hooks/useClickOutside";

interface SidebarLayoutProps {
  children: ReactNode;
}

const SIDEBAR_COLLAPSED_STORAGE_KEY = "sidebarCollapsed";

export default function SidebarLayout({ children }: SidebarLayoutProps) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const isCollapsedRef = useRef(false);

  useEffect(() => {
    try {
      // Restore after hydration so the first client render matches the server.
      const restoredIsCollapsed =
        window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === "true";
      isCollapsedRef.current = restoredIsCollapsed;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsCollapsed(restoredIsCollapsed);
    } catch {
      // Keep the default when browser storage is unavailable.
    }
  }, []);

  const toggleSidebar = () => {
    const nextIsCollapsed = !isCollapsedRef.current;
    isCollapsedRef.current = nextIsCollapsed;
    setIsCollapsed((old) => !old);
    try {
      window.localStorage.setItem(
        SIDEBAR_COLLAPSED_STORAGE_KEY,
        String(nextIsCollapsed),
      );
    } catch {
      // The toggle still works when browser storage is unavailable.
    }
  };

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
              aria-label="Toggle navigation menu"
              aria-expanded={mobileSidebarOpen}
              className="group flex items-center gap-2 p-2 pl-4 rounded-md hover:cursor-pointer"
              onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
            >
              <IoMdMenu className="h-7 w-7 text-white" />
            </button>
          </div>
        </div>
        <nav
          aria-label="Mobile navigation"
          className={clsx(
            "flex-col absolute z-2 w-full p-2 top-full max-h-[70dvh] overflow-y-auto bg-neutral-50 shadow-2xl",
            mobileSidebarOpen ? "flex" : "hidden",
          )}
        >
          <SidebarNavButtons
            isCollapsed={false}
            onNavigate={() => setMobileSidebarOpen(false)}
          />
        </nav>
      </div>
      {/* desktop sidebar */}
      <aside
        aria-label="Desktop sidebar"
        className={clsx(
          "hidden lg:flex flex-col relative overflow-y-auto p-2 gap-6 bg-[var(--color-navbar)] transition-all duration-300 shrink-0",
          isCollapsed ? "w-20" : "w-64",
        )}
      >
        {/* Collapse Toggle Button */}
        <Button
          variant="icon"
          colour="white"
          size="small"
          onClick={toggleSidebar}
          title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          icon={
            isCollapsed ? (
              <FiChevronRight className="h-4 w-4" />
            ) : (
              <FiChevronLeft className="h-4 w-4" />
            )
          }
          className="absolute -right-3.5 top-7 z-30 !h-7 !w-7 !p-0 !rounded-full border border-gray-600 bg-[var(--color-navbar)] !text-gray-300 hover:!text-white hover:bg-neutral-800 shadow-md"
        />

        {/* Header: Compact icon when collapsed, full title when expanded */}
        <LogoTitle
          className={isCollapsed ? "justify-center py-2" : "m-2"}
          textClassName={clsx(isCollapsed && "sr-only")}
        />

        {/* Hide VillageSelector when collapsed */}
        <div className="px-2" hidden={isCollapsed}>
          <VillageSelector />
        </div>

        <SidebarNavButtons isCollapsed={isCollapsed} />
      </aside>
      {/* Main Content */}
      <main className="w-full overflow-y-auto bg-neutral-75">{children}</main>
    </div>
  );
}

interface SidebarNavButtonsProps {
  isCollapsed: boolean;
  onNavigate?: () => void;
}

function SidebarNavButtons({
  isCollapsed,
  onNavigate,
}: SidebarNavButtonsProps) {
  const router = useRouter();

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push(paths.login());
  };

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
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col gap-2">
        {navigation.map((item) => {
          const selected =
            router.pathname == item.href ||
            router.pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.name}
              href={item.href}
              onClick={onNavigate}
              title={isCollapsed ? item.name : undefined}
              className={clsx(
                "group flex items-center gap-2 p-2 rounded-md hover:bg-secondary-75 hover:shadow-md",
                isCollapsed ? "justify-center" : "pl-4",
                selected && "bg-secondary-50",
              )}
            >
              <item.icon
                aria-hidden="true"
                className="h-5 w-5 shrink-0 text-gray-500 group-hover:text-gray-800"
              />
              <span
                className={clsx(
                  "text-gray-500 group-hover:text-gray-800 truncate",
                  isCollapsed && "sr-only",
                )}
              >
                {item.name}
              </span>
            </Link>
          );
        })}
      </div>
      <button
        className={clsx(
          "group flex items-center gap-2 p-2 rounded-md hover:cursor-pointer",
          isCollapsed ? "justify-center" : "pl-4",
        )}
        onClick={handleSignOut}
        title={isCollapsed ? "Sign out" : undefined}
      >
        <PiSignOutFill
          aria-hidden="true"
          className="h-5 w-5 shrink-0 text-gray-500 group-hover:text-gray-800"
        />
        <span
          className={clsx(
            "text-gray-500 group-hover:text-gray-800",
            isCollapsed && "sr-only",
          )}
        >
          Sign out
        </span>
      </button>
    </div>
  );
}
