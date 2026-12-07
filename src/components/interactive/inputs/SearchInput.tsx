import clsx from "clsx";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

export default function SearchInput({
  searchText,
  setSearchText,
  placeholder = "Search patients…",
  ariaLabel = "Search patients",
  className,
  inputClassName,
  onFocus,
}: {
  searchText: string;
  setSearchText: (text: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  inputClassName?: string;
  onFocus?: () => void;
}) {
  return (
    <div
      className={clsx(
        "flex flex-row grow items-center bg-neutral-50 border border-neutral-100 rounded-lg",
        className,
      )}
    >
      <Input
        aria-label={ariaLabel}
        className={clsx(
          // 44px tap target; 16px text stops iOS Safari zooming on focus.
          "h-11 w-full rounded-md border-neutral-100 bg-neutral-50 px-3 text-base md:text-base field-focus",
          "focus-visible:border-input focus-visible:ring-0",
          inputClassName,
        )}
        onChange={(e) => setSearchText(e.target.value)}
        onFocus={onFocus}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setSearchText("");
          }
        }}
        placeholder={placeholder}
        value={searchText}
      />
      <div className="flex h-11 w-11 shrink-0 items-center justify-center">
        <Search aria-hidden="true" className="size-4 text-neutral-400" />
      </div>
    </div>
  );
}
