import type { DropdownOption } from "@/components/form/app-form";
import type { teams } from "@/lib/constants/users";
import { trpc } from "@/utils/trpc";

const PN_TEAM: (typeof teams)[number] = "PN";

// Lets a dropdown be cleared back to "nothing chosen" (saved as null).
export const NOT_SELECTED: DropdownOption = {
  label: "Not selected",
  value: "",
};

// Disabled so it can't be submitted while the real options load.
export const LOADING_OPTIONS: DropdownOption = {
  label: "Loading options…",
  value: "__loading__",
  disabled: true,
};

export type PnMemberOptions = {
  options: DropdownOption[];
  isError: boolean;
  refetch: () => void;
};

/** PN members, plus the saved member in case they have since moved team. */
export function usePnMemberOptions(
  savedMemberId: string | null,
): PnMemberOptions {
  const {
    data: users = [],
    isLoading,
    isError,
    refetch,
  } = trpc.usersRouter.list.useQuery();

  const pickableUsers = users.filter(
    (user) => user.team === PN_TEAM || user.id === savedMemberId,
  );
  const memberOptions = pickableUsers.map((user) => ({
    label: user.name,
    value: user.id,
  }));

  return {
    options: [
      NOT_SELECTED,
      ...(isLoading ? [LOADING_OPTIONS] : []),
      ...memberOptions,
    ],
    isError,
    refetch: () => {
      void refetch();
    },
  };
}
