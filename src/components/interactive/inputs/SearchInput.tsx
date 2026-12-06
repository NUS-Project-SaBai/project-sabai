import clsx from "clsx";
import { IoSearch } from "react-icons/io5";

export default function SearchInput({
  searchText,
  setSearchText,
  placeholder = "Search patients…",
  className,
  inputClassName,
  onFocus,
  ariaLabel = "Search patients",
}: {
  searchText: string;
  setSearchText: (text: string) => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  onFocus?: () => void;
  /** Accessible name for the search box; defaults to "Search patients". */
  ariaLabel?: string;
}) {
  return (
    <div
      className={clsx(
        "flex flex-row grow bg-neutral-50 border border-neutral-100 rounded-lg",
        className,
      )}
    >
      <input
        aria-label={ariaLabel}
        className={clsx(
          "w-full rounded-md border border-neutral-100 bg-neutral-50 px-3 py-2 field-focus",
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
      <div className="p-2">
        <IoSearch className="text-neutral-400" />
      </div>
    </div>
  );
}
