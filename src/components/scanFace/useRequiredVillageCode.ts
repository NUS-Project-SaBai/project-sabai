import toast from "react-hot-toast";
import { useVillageCode } from "@/lib/context/VillageCodeContext";

export function useRequiredVillageCode() {
  const { selectedVillageCodeId } = useVillageCode();

  function ensureVillageCode(): boolean {
    if (!selectedVillageCodeId) {
      toast.error("Please select a village code before submitting.");
      return false;
    }
    return true;
  }

  return { selectedVillageCodeId, ensureVillageCode };
}
