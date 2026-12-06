import { PointerEvent, ReactNode, useRef, useState } from "react";
import {
  Tooltip as TooltipRoot,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

/**
 * Shows `content` in a bubble on hover, focus, or a touch/pen tap. The bubble
 * stays in the DOM while hidden so the control can reference `id` from
 * `aria-describedby`.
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
    // Pointers that can't hover open on tap. With `disableHoverableContent`,
    // Radix handles closing.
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
        // The always-mounted layer sees the opening tap on the trigger as an
        // outside press; ignore it so the bubble doesn't close immediately.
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
