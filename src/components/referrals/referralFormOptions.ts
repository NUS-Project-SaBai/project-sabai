import type { DropdownOption } from "@/components/interactive/RHF/RHFDropdown";
import { trpc } from "@/utils/trpc";

const PN_TEAM = "PN";

// Lets a dropdown be cleared back to "nothing chosen" (saved as null).
export const NOT_SELECTED: DropdownOption = {
  label: "Not selected",
  value: "",
};

/**
 * Whether a user's team is PN. Team is matched ignoring case and surrounding
 * spaces, since it is free text.
 * @param team - The user's team, if any.
 */
function isPnTeam(team: string | null | undefined): boolean {
  if (!team) return false;
  return team.trim().toUpperCase() === PN_TEAM;
}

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
    (user) => isPnTeam(user.team) || user.id === savedMemberId,
  );
  const memberOptions = pickableUsers.map((user) => ({
    label: user.name,
    value: user.id,
  }));

  return [NOT_SELECTED, ...memberOptions];
}
