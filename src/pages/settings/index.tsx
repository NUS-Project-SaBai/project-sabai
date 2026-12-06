import Link from "next/link";
import { Building2, ChevronRight, MapPin } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import { AppPanel } from "@/components/app/AppPanel";
import { paths } from "@/utils/paths";

const settingsItems = [
  {
    name: "Village Codes",
    href: paths.settingsVillageCodes(),
    icon: MapPin,
    description: "The code and colour that start each patient's ID.",
  },
  {
    name: "Referral Partners",
    href: paths.settingsReferralPartners(),
    icon: Building2,
    description: "Clinics and hospitals patients are referred to.",
  },
  {
    name: "Referral Runs",
    href: paths.settingsReferralRuns(),
    icon: MdOutlineDirectionsBus,
    description: "Manage bus run dates and times.",
  },
];

export default function SettingsPage() {
  return (
    <div className="flex max-w-3xl flex-col">
      <PageTitle title="Settings" />
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: paths.home() },
          { label: "Settings" },
        ]}
        title="Settings"
      />
      <AppPanel flush>
        <ul className="divide-y divide-border">
          {settingsItems.map((item) => (
            <li
              key={item.name}
              className="group relative flex items-center gap-3 px-3 py-2 hover:bg-accent/60 has-[a:focus-visible]:bg-accent touch:min-h-14"
            >
              <item.icon aria-hidden className="size-5 shrink-0 text-chrome" />
              <div className="min-w-0 flex-1">
                <Link
                  href={item.href}
                  className="block font-bold group-hover:text-primary after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
                >
                  {item.name}
                </Link>
                <p className="text-xs text-muted-foreground touch:text-sm">
                  {item.description}
                </p>
              </div>
              <ChevronRight
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground group-hover:text-primary"
              />
            </li>
          ))}
        </ul>
      </AppPanel>
    </div>
  );
}
