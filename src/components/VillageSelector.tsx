import { useVillageCode } from "@/lib/context/VillageCodeContext";
import { HiChevronDown } from "react-icons/hi2";
import { clsx } from "clsx";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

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
      <div className="relative w-full max-w-52">
        <div className="flex items-center gap-2 px-3 py-2 bg-white rounded-lg border border-slate-200">
          <span className="text-sm text-slate-600">Loading…</span>
        </div>
      </div>
    );
  }

  if (!villageCodes || villageCodes.length === 0) {
    return (
      <div className="relative w-full max-w-52">
        <div className="px-3 py-2 bg-amber-50 text-amber-700 rounded-lg border border-amber-200 text-sm">
          No villages available
        </div>
      </div>
    );
  }

  const handleVillageSelect = (villageId: number) => {
    setSelectedVillageCodeId(villageId);
  };

  return (
    <div className="relative w-full max-w-52">
      <div className="text-xs text-slate-500 mb-3 px-1 text-white">
        Village for new patients & visits
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="group w-full min-h-11 flex items-center gap-2 px-3 py-2 bg-white rounded-lg border border-slate-200 hover:border-slate-300 transition-colors field-focus"
          >
            {selectedVillage ? (
              <>
                <div
                  className="w-3 h-3 shrink-0 rounded-full"
                  style={{ backgroundColor: selectedVillage.colorHex }}
                />
                <span className="truncate text-sm font-medium text-slate-700">
                  {selectedVillage.name}
                </span>
              </>
            ) : (
              <span className="truncate text-sm text-slate-500">
                Select Village
              </span>
            )}
            <HiChevronDown className="w-4 h-4 shrink-0 text-slate-500 transition-transform ml-auto group-data-[state=open]:rotate-180" />
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="start" className="p-1">
          {villageCodes.map((village) => (
            <DropdownMenuItem
              key={village.id}
              onSelect={() => handleVillageSelect(village.id)}
              className={clsx(
                "min-h-11 gap-2 px-3 py-2",
                selectedVillageCodeId === village.id && "bg-slate-50",
              )}
            >
              <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: village.colorHex }}
              />
              <span className="text-sm font-medium">{village.name}</span>
              <span className="text-xs text-slate-500 ml-auto">
                {village.code}
              </span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
