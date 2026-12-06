import Link from "next/link";
import { ChevronDown, MapPin, RefreshCw, Settings } from "lucide-react";
import { cn } from "cn";
import { useVillageCode } from "@/lib/context/VillageCodeContext";
import { queryView } from "@/lib/machines/queryView";
import { paths } from "@/utils/paths";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/**
 * The village new patients and visits are recorded against, in the app bar.
 * `compact` (phones) shows just the colour swatch and village code.
 */
export default function VillageSelector({
  compact = false,
}: {
  compact?: boolean;
}) {
  const {
    selectedVillageCodeId,
    setSelectedVillageCodeId,
    villageCodes,
    isError,
    error,
    refetch,
  } = useVillageCode();
  const view = queryView({
    data: villageCodes ?? undefined,
    isError: Boolean(isError),
    error,
  });

  if (view.status === "pending") {
    return (
      <span role="status" className="px-2 text-xs opacity-80 touch:text-sm">
        Loading villages…
      </span>
    );
  }

  // A failed load is not "no villages": offer a retry instead of settings.
  if (view.status === "error") {
    return (
      <button
        type="button"
        onClick={() => refetch?.()}
        aria-label="Villages could not be loaded. Retry"
        title="Villages could not be loaded. Retry"
        className="flex items-center gap-1.5 border border-warning-border bg-warning-subtle px-2 py-1 text-xs text-warning hover:underline touch:text-sm"
      >
        <RefreshCw aria-hidden className="size-3.5 shrink-0" />
        {compact ? "Retry" : "Villages unavailable · Retry"}
      </button>
    );
  }

  if (view.status === "empty") {
    return (
      <Link
        href={paths.settingsVillageCodes()}
        title="Manage village codes"
        className="border border-warning-border bg-warning-subtle px-2 py-1 text-xs text-warning hover:underline touch:text-sm"
      >
        No villages available
      </Link>
    );
  }

  const villages = view.data;
  const selectedVillage = villages.find(
    (village) => village.id === selectedVillageCodeId,
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Village for new patients and visits"
          className={cn(
            "flex h-9 items-center gap-2 border border-chrome-hover bg-chrome-hover px-2 text-sm text-chrome-foreground hover:bg-chrome-hover/80 hover:text-white touch:h-11",
            compact ? "w-auto" : "w-48 xl:w-56",
          )}
        >
          {!compact || !selectedVillage ? (
            <MapPin aria-hidden className="size-4 shrink-0" />
          ) : null}
          {selectedVillage ? (
            <>
              <span
                aria-hidden
                className="size-2.5 shrink-0"
                style={{ backgroundColor: selectedVillage.colorHex }}
              />
              <span
                className={cn(
                  "max-w-24 truncate",
                  compact && "font-mono font-semibold",
                )}
              >
                {compact ? selectedVillage.code : selectedVillage.name}
              </span>
            </>
          ) : (
            <span className="font-bold text-amber-200">
              {compact ? "Village" : "Select village"}
            </span>
          )}
          <ChevronDown aria-hidden className="ml-auto size-4 shrink-0" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>
          Village for new patients &amp; visits
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup
          value={
            selectedVillageCodeId === null ? "" : String(selectedVillageCodeId)
          }
          onValueChange={(value) => setSelectedVillageCodeId(Number(value))}
        >
          {villages.map((village) => (
            <DropdownMenuRadioItem key={village.id} value={String(village.id)}>
              <span
                aria-hidden
                className="size-2.5 shrink-0"
                style={{ backgroundColor: village.colorHex }}
              />
              <span className="flex-1">{village.name}</span>
              <span className="font-mono text-muted-foreground">
                {village.code}
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link
            href={paths.settingsVillageCodes()}
            className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground"
          >
            <Settings aria-hidden className="size-3.5" />
            Manage village codes…
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
