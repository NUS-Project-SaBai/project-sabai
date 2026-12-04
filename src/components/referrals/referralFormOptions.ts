import type { DropdownOption } from "@/components/interactive/RHF/RHFDropdown";
import type { teams } from "@/lib/constants/users";
import { trpc } from "@/utils/trpc";

const PN_TEAM: (typeof teams)[number] = "PN";

// Lets a dropdown be cleared back to "nothing chosen" (saved as null).
export const NOT_SELECTED: DropdownOption = {
  label: "Not selected",
  value: "",
};

/**
 * Dropdown options for picking a PN member on a referral. Only PN members can
 * be picked, but the member already saved is kept so they still show if they
 * have since moved team.
 * @param savedMemberId - The member currently saved on the referral, if any.
 */
export function usePnMemberOptions(
  savedMemberId: string | null,
): DropdownOption[] {
  const { data: users = [] } = trpc.usersRouter.list.useQuery();

  const pickableUsers = users.filter(
    (user) => user.team === PN_TEAM || user.id === savedMemberId,
  );
  const memberOptions = pickableUsers.map((user) => ({
    label: user.name,
    value: user.id,
  }));

  return [NOT_SELECTED, ...memberOptions];
}
