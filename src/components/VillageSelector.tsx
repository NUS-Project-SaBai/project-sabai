import { ChevronDown } from "lucide-react";
import { cn } from "cn";
import { useVillageCode } from "@/lib/context/VillageCodeContext";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const triggerClass =
  "flex h-9 max-w-52 items-center gap-2 border border-chrome-hover px-2.5 text-sm text-chrome-foreground hover:bg-chrome-hover touch:h-11";

/**
 * The village new patients and visits are registered under, in the app bar.
 * On phones the trigger shrinks to the colour dot and code.
 */
export default function VillageSelector() {
  const {
    selectedVillageCodeId,
    setSelectedVillageCodeId,
    villageCodes,
    isLoading,
  } = useVillageCode();

  const selectedVillage = villageCodes?.find(
    (v) => v.id === selectedVillageCodeId,
  );

  if (isLoading) {
    return (
      <span className={cn(triggerClass, "text-chrome-foreground/70")}>
        Loading…
      </span>
    );
  }

  if (!villageCodes || villageCodes.length === 0) {
    return (
      <span className="flex h-9 items-center bg-warning-subtle px-2.5 text-sm font-semibold text-warning touch:h-11">
        No villages
      </span>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          title="Village for new patients and visits"
          className={cn(
            triggerClass,
            !selectedVillage && "bg-warning-subtle font-semibold text-warning",
          )}
        >
          <span className="sr-only">Village for new patients and visits: </span>
          {selectedVillage ? (
            <>
              <span
                aria-hidden
                className="size-3 shrink-0 rounded-full ring-1 ring-white/60"
                style={{ backgroundColor: selectedVillage.colorHex }}
              />
              <span className="truncate font-semibold max-sm:hidden">
                {selectedVillage.name}
              </span>
              <span className="font-mono font-semibold sm:hidden">
                {selectedVillage.code}
              </span>
            </>
          ) : (
            <span className="truncate">
              <span className="max-sm:hidden">Select village</span>
              <span className="sm:hidden">Village</span>
            </span>
          )}
          <ChevronDown aria-hidden className="size-4 shrink-0 opacity-80" />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="min-w-56 p-1">
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          Village for new patients and visits
        </DropdownMenuLabel>
        {villageCodes.map((village) => (
          <DropdownMenuItem
            key={village.id}
            onSelect={() => setSelectedVillageCodeId(village.id)}
            className={cn(
              "gap-2",
              selectedVillageCodeId === village.id && "bg-accent font-semibold",
            )}
          >
            <span
              aria-hidden
              className="size-3 rounded-full"
              style={{ backgroundColor: village.colorHex }}
            />
            <span className="text-sm">{village.name}</span>
            <span className="ml-auto font-mono text-xs text-muted-foreground">
              {village.code}
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
