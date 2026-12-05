import clsx from "clsx";
import { IoSearch } from "react-icons/io5";

export default function SearchInput({
  searchText,
  setSearchText,
  placeholder = "Search patients...",
  className,
  inputClassName,
  onFocus,
}: {
  searchText: string;
  setSearchText: (text: string) => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  onFocus?: () => void;
}) {
  return (
    <div
      className={clsx(
        "flex flex-row grow bg-neutral-50 border border-neutral-100 rounded-lg",
        className,
      )}
    >
      <input
        className={clsx("bg-neutral-50 focus:outline-none", inputClassName)}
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
