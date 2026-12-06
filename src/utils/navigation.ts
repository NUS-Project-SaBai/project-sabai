import {
  Bell,
  Building2,
  ClipboardList,
  Eye,
  FlaskConical,
  HeartPulse,
  MapPin,
  Pill,
  ScanFace,
  Send,
  Settings,
  Smile,
  Stethoscope,
  Tag,
  Users,
  type LucideIcon,
} from "lucide-react";
import { paths } from "@/utils/paths";

export interface NavItem {
  name: string;
  href: string;
  icon: LucideIcon;
  /** Words staff might type for this page in the search ("bp" → Vitals). */
  keywords: string;
  /** Other routes this entry stands for (Stock covers brands and ingredients). */
  alsoActiveOn?: string[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

/** The sidebar, grouped by where the work happens in the clinic. */
export const navGroups: NavGroup[] = [
  {
    label: "Patients",
    items: [
      {
        name: "Scan face",
        href: paths.scanFace(),
        icon: ScanFace,
        keywords:
          "camera photo face match register new patient registration front desk start visit find",
      },
      {
        name: "Patients",
        href: paths.patient(),
        icon: Users,
        keywords: "patient list records demographics registry",
      },
    ],
  },
  {
    label: "Stations",
    items: [
      {
        name: "Vitals",
        href: paths.vitals(),
        icon: HeartPulse,
        keywords:
          "bp blood pressure height weight bmi temperature heart rate pulse glucose hba1c urine growth chart",
      },
      {
        name: "Vision",
        href: paths.vision(),
        icon: Eye,
        keywords: "eye eyesight glasses acuity pinhole prescription",
      },
      {
        name: "Consults",
        href: paths.consults(),
        icon: Stethoscope,
        keywords: "consult doctor diagnosis plan history prescribe",
      },
      {
        name: "Dental",
        href: paths.dental(),
        icon: Smile,
        keywords: "teeth tooth dentist oral caries",
      },
    ],
  },
  {
    label: "Pharmacy",
    items: [
      {
        name: "Orders",
        href: paths.orders(),
        icon: ClipboardList,
        keywords: "prescriptions pharmacy dispense queue medication",
      },
      {
        name: "Stock",
        href: paths.medicationStock(),
        icon: Pill,
        keywords:
          "medication stock medicine drugs pharmacy inventory split expiry",
        alsoActiveOn: [
          paths.medicationBrands(),
          paths.medicationActiveIngredients(),
        ],
      },
    ],
  },
  {
    label: "Referrals",
    items: [
      {
        name: "Referrals",
        href: paths.referrals(),
        icon: Send,
        keywords: "referral hospital specialist outcome status follow-up",
      },
    ],
  },
  {
    label: "Admin",
    items: [
      {
        name: "Notifications",
        href: paths.notifications(),
        icon: Bell,
        keywords: "broadcast alert announcement message send",
      },
      {
        name: "Settings",
        href: paths.settings(),
        icon: Settings,
        keywords: "configuration admin",
      },
    ],
  },
];

/** Pages that are not in the sidebar but can be found by search. */
export const subPages: NavItem[] = [
  {
    name: "Medication brands",
    href: paths.medicationBrands(),
    icon: Tag,
    keywords: "brand medicine stock pharmacy",
  },
  {
    name: "Active ingredients",
    href: paths.medicationActiveIngredients(),
    icon: FlaskConical,
    keywords: "ingredient unit low stock threshold pharmacy",
  },
  {
    name: "Village codes",
    href: paths.settingsVillageCodes(),
    icon: MapPin,
    keywords: "village code colour color location settings",
  },
  {
    name: "Referral partners",
    href: paths.settingsReferralPartners(),
    icon: Building2,
    keywords: "partner clinic hospital specialist settings",
  },
];

export const allNavItems = navGroups.flatMap((group) => group.items);

/** Whether `pathname` is on this sidebar entry. */
export function isNavItemActive(pathname: string, item: NavItem) {
  return [item.href, ...(item.alsoActiveOn ?? [])].some(
    (href) => pathname === href || pathname.startsWith(`${href}/`),
  );
}
