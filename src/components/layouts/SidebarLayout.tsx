import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/router";
import { ReactNode, useEffect } from "react";
import { LogOut, Menu, ScanFace, Search } from "lucide-react";
import { cn } from "cn";
import { paths } from "@/utils/paths";
import {
  allNavItems,
  isNavItemActive,
  navGroups,
  subPages,
} from "@/utils/navigation";
import SabaiLogo from "@/components/SabaiLogo";
import VillageSelector from "@/components/VillageSelector";
import { usePatientSearchLink } from "@/hooks/usePatientSearchLink";
import { useSignOut, useSigningOut } from "@/hooks/useSignOut";
import { useMachine } from "@/lib/machines/machine";
import { shellOverlayMachine } from "@/lib/machines/shellOverlay";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

// The search (and MiniSearch) loads on first use, not with every page.
const loadSearch = () => import("@/components/layouts/UniversalSearch");
const UniversalSearch = dynamic(loadSearch, { ssr: false });

const chromeIconButton =
  "flex size-9 shrink-0 items-center justify-center hover:bg-chrome-hover hover:text-white touch:size-11";

/** The section the user is in, named in the app bar on phones. */
function sectionName(pathname: string) {
  return (
    [...subPages, ...allNavItems].find((item) =>
      isNavItemActive(pathname, item),
    )?.name ?? "Project Sa'bai"
  );
}

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
  );
}

/** A dialog, sheet or alert is open (ours or a page's). */
function isDialogOpen() {
  return (
    document.querySelector(
      '[role="dialog"], [role="alertdialog"], dialog[open]',
    ) !== null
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
  // One overlay at a time: the phone navigation sheet or the search.
  const [overlay, send] = useMachine(shellOverlayMachine);
  const mobileSidebarOpen = overlay.kind === "nav";
  const openSearch = () => send({ type: "openSearch" });
  const { placeholder } = usePatientSearchLink();
  const { pathname } = useRouter();

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const isShortcut =
        (event.key === "k" && (event.metaKey || event.ctrlKey)) ||
        (event.key === "/" && !isTypingTarget(event.target));
      // Never open the search over another dialog (a form, a confirmation,
      // the navigation sheet): it would steal focus from it.
      if (isShortcut && !isDialogOpen()) {
        event.preventDefault();
        send({ type: "openSearch" });
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [send]);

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
          <Sheet
            open={mobileSidebarOpen}
            onOpenChange={(open) =>
              send(
                open ? { type: "openNav" } : { type: "closed", overlay: "nav" },
              )
            }
          >
            <SheetTrigger asChild>
              <button
                type="button"
                aria-expanded={mobileSidebarOpen}
                aria-controls="mobile-sidebar-menu"
                className={cn(chromeIconButton, "lg:hidden")}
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
              <SidebarNav
                onNavigate={() => send({ type: "closed", overlay: "nav" })}
              />
            </SheetContent>
          </Sheet>
          {/* Phones: the section name stands in for the search box. */}
          <p
            aria-hidden
            className="min-w-0 flex-1 truncate text-base font-semibold text-white sm:hidden"
          >
            {sectionName(pathname)}
          </p>
          <button
            type="button"
            onClick={openSearch}
            // Start downloading the dialog before the click lands.
            onPointerEnter={() => void loadSearch()}
            onFocus={() => void loadSearch()}
            aria-haspopup="dialog"
            aria-keyshortcuts="/ Control+K Meta+K"
            className="hidden h-9 max-w-xl min-w-0 flex-1 cursor-pointer items-center gap-2 border border-chrome-hover bg-white px-2.5 text-left text-sm text-muted-foreground hover:border-white sm:flex touch:h-11 touch:text-base"
          >
            <Search aria-hidden className="size-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate">{placeholder}</span>
            <span
              aria-hidden
              className="hidden items-center gap-1 sm:flex [@media(pointer:coarse)]:hidden"
            >
              <kbd className="border border-border bg-muted px-1.5 font-mono text-xs">
                /
              </kbd>
              <kbd className="border border-border bg-muted px-1.5 font-mono text-xs">
                Ctrl K
              </kbd>
            </span>
          </button>
          {/* Mounted only while open, so every search starts fresh. */}
          {overlay.kind === "search" ? (
            <UniversalSearch
              open
              onOpenChange={(open) => {
                if (!open) send({ type: "closed", overlay: "search" });
              }}
            />
          ) : null}
          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
            <div className="md:hidden">
              <VillageSelector compact />
            </div>
            <button
              type="button"
              onClick={openSearch}
              onPointerEnter={() => void loadSearch()}
              aria-haspopup="dialog"
              aria-label={placeholder}
              className={cn(chromeIconButton, "sm:hidden")}
            >
              <Search aria-hidden className="size-5" />
            </button>
            {pathname !== paths.scanFace() ? (
              <Link
                href={paths.scanFace()}
                aria-label="Find patient by face"
                title="Find patient by face"
                className={chromeIconButton}
              >
                <ScanFace aria-hidden className="size-5" />
              </Link>
            ) : null}
            <div className="hidden md:block">
              <VillageSelector />
            </div>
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
  const handleSignOut = useSignOut();
  const signingOut = useSigningOut();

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
                const selected = isNavItemActive(router.pathname, item);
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
        className="mt-3 flex h-9 items-center gap-2.5 border-t border-border px-3 pt-1 text-sm text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-60 touch:h-11"
        onClick={handleSignOut}
        disabled={signingOut}
        aria-busy={signingOut}
      >
        <LogOut aria-hidden className="size-4 shrink-0" />
        {signingOut ? "Signing out…" : "Sign out"}
      </button>
    </nav>
  );
}
