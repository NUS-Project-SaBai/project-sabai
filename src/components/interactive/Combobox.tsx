import { useId, useRef, useState, type ReactNode } from "react";
import { defaultFilter } from "cmdk";
import { CheckIcon, ChevronsUpDownIcon } from "lucide-react";
import { cn } from "cn";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export type ComboboxValue = string | number | boolean;

export interface ComboboxOption<T extends ComboboxValue = string> {
  value: T;
  label: string;
  /** Extra words that should find this option (e.g. a brand name). */
  keywords?: readonly string[];
  /** Muted text after the label, e.g. a village name or a stock count. */
  detail?: ReactNode;
  /** Shown before the label, e.g. a colour swatch. */
  leading?: ReactNode;
  disabled?: boolean;
}

/** Lists longer than this get a search box; shorter ones stay a plain list. */
export const COMBOBOX_SEARCH_THRESHOLD = 7;

export interface ComboboxProps<T extends ComboboxValue = string> {
  options: readonly ComboboxOption<T>[];
  /** The chosen value; anything that matches no option shows the placeholder. */
  value: T | "" | null | undefined;
  onChange: (value: T) => void;
  /** Id of the trigger, so a `<label htmlFor>` names it. */
  id?: string;
  /** Accessible name when there is no visible label. */
  "aria-label"?: string;
  "aria-describedby"?: string;
  invalid?: boolean;
  disabled?: boolean;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  /** Show the search box. Default: when there are more than 7 options. */
  searchable?: boolean;
  /** Saving the choice: disabled, with a wait cursor. */
  busy?: boolean;
  onBlur?: () => void;
  className?: string;
}

const itemKey = (value: ComboboxValue) => `${typeof value}:${String(value)}`;

/**
 * A select whose list can be searched: a button showing the choice, and a
 * popover list (shadcn Popover + Command) that filters as you type when the
 * list is long. Keyboard: Enter/Space/↓ opens, type to filter, ↑/↓ move,
 * Enter picks, Esc closes and returns focus to the button.
 */
export function Combobox<T extends ComboboxValue = string>({
  options,
  value,
  onChange,
  id,
  "aria-label": ariaLabel,
  "aria-describedby": ariaDescribedBy,
  invalid = false,
  disabled = false,
  placeholder = "Select an option",
  searchPlaceholder = "Search…",
  emptyMessage = "No matches.",
  searchable,
  busy = false,
  onBlur,
  className,
}: ComboboxProps<T>) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const commandRef = useRef<HTMLDivElement>(null);
  const selected = options.find((option) => option.value === value);
  const showSearch = searchable ?? options.length > COMBOBOX_SEARCH_THRESHOLD;
  const labels = new Map(options.map((o) => [itemKey(o.value), o]));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-controls={open ? listId : undefined}
          aria-label={ariaLabel}
          aria-describedby={ariaDescribedBy}
          aria-invalid={invalid || undefined}
          aria-busy={busy || undefined}
          disabled={disabled || busy}
          onBlur={onBlur}
          data-slot="select-trigger"
          className={cn(
            "flex h-8 w-full min-w-0 touch:h-11 touch:text-base items-center justify-between gap-1.5 rounded-lg border border-input bg-card py-2 pr-2 pl-2.5 text-left text-sm whitespace-nowrap transition-colors outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-busy:cursor-wait aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20",
            className,
          )}
        >
          <span
            className={cn(
              "flex min-w-0 items-center gap-1.5 truncate",
              !selected && "text-muted-foreground",
            )}
          >
            {selected?.leading}
            <span className="truncate">{selected?.label ?? placeholder}</span>
          </span>
          <ChevronsUpDownIcon
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground"
          />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) min-w-56 p-0"
        onOpenAutoFocus={(event) => {
          // Without a search box, focus the list so the arrow keys work.
          if (!showSearch) {
            event.preventDefault();
            commandRef.current?.focus();
          }
        }}
      >
        <Command
          ref={commandRef}
          tabIndex={-1}
          className="outline-none"
          defaultValue={selected ? itemKey(selected.value) : undefined}
          // Match on what people read (label and keywords), not on ids.
          filter={(key, search) => {
            const option = labels.get(key);
            if (!option) return 0;
            return defaultFilter(
              [option.label, ...(option.keywords ?? [])].join(" "),
              search,
            );
          }}
        >
          {showSearch ? (
            <CommandInput
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
            />
          ) : null}
          <CommandList id={listId}>
            <CommandEmpty>{emptyMessage}</CommandEmpty>
            <CommandGroup>
              {options.map((option) => {
                const isChosen = option.value === value;
                return (
                  <CommandItem
                    key={itemKey(option.value)}
                    value={itemKey(option.value)}
                    disabled={option.disabled}
                    data-checked={isChosen || undefined}
                    onSelect={() => {
                      onChange(option.value);
                      setOpen(false);
                    }}
                  >
                    {option.leading}
                    <span className="min-w-0 flex-1 truncate">
                      {option.label}
                    </span>
                    {option.detail ? (
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {option.detail}
                      </span>
                    ) : null}
                    <CheckIcon
                      aria-hidden
                      className={cn(
                        "size-4 text-primary",
                        !isChosen && "invisible",
                      )}
                    />
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
