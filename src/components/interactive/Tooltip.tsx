import { PointerEvent, ReactNode, useRef, useState } from "react";
import {
  Tooltip as TooltipRoot,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

/**
 * Shows `content` in a bubble next to `children`.
 *
 * Radix owns the interaction: hover and keyboard focus open the bubble, and
 * pressing outside it dismisses it. A short delay keeps accidental hovers from
 * flashing it on touch-capable laptops.
 *
 * On touch and pen, where there is no hover, a tap opens the bubble so it stays
 * reachable on phones and tablets; tapping elsewhere dismisses it.
 *
 * The bubble stays in the DOM (visually hidden) so the wrapped control can
 * point `aria-describedby` at `id` and screen readers still get the text.
 * @param id - id for the tooltip element, for `aria-describedby` on the control.
 * @param content - Text shown in the tooltip.
 */
export function Tooltip({
  id,
  content,
  children,
}: {
  id: string;
  content: string;
  children: ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLSpanElement>(null);

  function handlePointerDown(event: PointerEvent<HTMLSpanElement>) {
    // `disableHoverableContent` makes Radix close on pointer-down while it is
    // open, so this only needs to open it for pointers that cannot hover.
    if (event.pointerType !== "mouse") setIsOpen(true);
  }

  return (
    <TooltipRoot
      open={isOpen}
      onOpenChange={setIsOpen}
      delayDuration={300}
      disableHoverableContent
    >
      <TooltipTrigger asChild>
        <span
          ref={triggerRef}
          className="relative inline-flex"
          onPointerDown={handlePointerDown}
        >
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent
        id={id}
        role="tooltip"
        sideOffset={8}
        forceMount
        // Radix portals the bubble and drops it from the DOM while closed.
        // Keeping it mounted (and `sr-only` while closed) preserves the
        // `aria-describedby` contract; the arrow is hidden to keep the
        // original flat bubble. While mounted, the layer is listening for an
        // outside press even when collapsed, so a press on the trigger must
        // not immediately dismiss the bubble it is opening.
        onPointerDownOutside={(event) => {
          if (triggerRef.current?.contains(event.target as Node)) {
            event.preventDefault();
          }
        }}
        className="rounded-md bg-slate-800 px-3 py-2 text-xs font-normal text-white shadow-lg data-[state=closed]:sr-only [&>svg]:hidden"
      >
        {content}
      </TooltipContent>
    </TooltipRoot>
  );
}
