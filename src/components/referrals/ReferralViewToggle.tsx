import clsx from "clsx";

export const REFERRAL_VIEWS = [
  { value: "list", label: "List" },
  { value: "runs", label: "By bus run" },
] as const;

export type ReferralView = (typeof REFERRAL_VIEWS)[number]["value"];

/** Switches the referrals page between the flat list and the bus run view. */
export function ReferralViewToggle({
  view,
  onChange,
}: {
  view: ReferralView;
  onChange: (view: ReferralView) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Referral view"
      className="inline-flex rounded-lg border border-slate-300 bg-white p-1"
    >
      {REFERRAL_VIEWS.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={view === option.value}
          onClick={() => onChange(option.value)}
          className={clsx(
            "rounded-md px-3 py-1.5 text-sm font-medium transition",
            view === option.value
              ? "bg-indigo-600 text-white"
              : "text-slate-700 hover:bg-slate-100",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
