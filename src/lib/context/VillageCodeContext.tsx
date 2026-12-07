import {
  createContext,
  useContext,
  ReactNode,
  useCallback,
  useEffect,
  useMemo,
} from "react";
import { trpc } from "@/utils/trpc";
import { useSaveOnWrite } from "@/hooks/useSaveOnWrite";
import type { VillageCode } from "@/db/schema/villageCodes";

interface VillageCodeContextValue {
  selectedVillageCodeId: number | null;
  setSelectedVillageCodeId: (id: number | null) => void;
  villageCodes: VillageCode[] | undefined;
  isLoading: boolean;
  /** The list failed to load (with `villageCodes` kept if it loaded before). */
  isError: boolean;
  error: unknown;
  refetch: () => void;
}

const STORAGE_KEY = "villageCodeState";
const forgetListeners = new Set<() => void>();

/**
 * Forgets the selected village (on sign-out: devices are shared, and the
 * next user picks their own village).
 */
export function forgetSelectedVillage() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing stored.
  }
  forgetListeners.forEach((listener) => listener());
}

const VillageCodeContext = createContext<VillageCodeContextValue | undefined>(
  undefined,
);

export function VillageCodeProvider({ children }: { children: ReactNode }) {
  const {
    data: villageCodes,
    isLoading,
    isError,
    error,
    refetch,
  } = trpc.villageCodesRouter.list.useQuery({ includeHidden: false });

  const [villageState, setVillageState, clearVillageState] = useSaveOnWrite<{
    selectedVillageCodeId: number | null;
  }>(STORAGE_KEY, { selectedVillageCodeId: null }, [], 0);

  useEffect(() => {
    forgetListeners.add(clearVillageState);
    return () => {
      forgetListeners.delete(clearVillageState);
    };
  }, [clearVillageState]);

  const selectedVillageCodeId = villageState.selectedVillageCodeId;

  const setSelectedVillageCodeId = useCallback(
    (id: number | null) => {
      setVillageState({ selectedVillageCodeId: id });
    },
    [setVillageState],
  );

  // Clear a stored village that has since been hidden or deleted.
  useEffect(() => {
    if (
      villageCodes &&
      selectedVillageCodeId !== null &&
      !villageCodes.some((v) => v.id === selectedVillageCodeId)
    ) {
      setSelectedVillageCodeId(null);
    }
  }, [villageCodes, selectedVillageCodeId, setSelectedVillageCodeId]);

  const value = useMemo(
    () => ({
      selectedVillageCodeId,
      setSelectedVillageCodeId,
      villageCodes,
      isLoading,
      isError,
      error,
      refetch: () => void refetch(),
    }),
    [
      selectedVillageCodeId,
      setSelectedVillageCodeId,
      villageCodes,
      isLoading,
      isError,
      error,
      refetch,
    ],
  );

  return (
    <VillageCodeContext.Provider value={value}>
      {children}
    </VillageCodeContext.Provider>
  );
}

export function useVillageCode() {
  const context = useContext(VillageCodeContext);
  if (context === undefined) {
    throw new Error("useVillageCode must be used within a VillageCodeProvider");
  }
  return context;
}
