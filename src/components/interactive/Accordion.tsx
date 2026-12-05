import { ReactNode } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const ITEM_VALUE = "section";

const triggerClassName = [
  "flex w-full items-center justify-between gap-4 rounded-none border-0 border-l-4 border-l-transparent px-5 py-4 text-left text-lg font-semibold transition outline-none",
  "bg-slate-100 text-slate-900 hover:bg-slate-200 hover:no-underline",
  "focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-400",
  "**:data-[slot=accordion-trigger-icon]:size-5 **:data-[slot=accordion-trigger-icon]:text-current",
  "data-[state=open]:border-l-indigo-500 data-[state=open]:bg-indigo-50 data-[state=open]:text-indigo-900 data-[state=open]:hover:bg-indigo-100 data-[state=open]:focus-visible:border-l-indigo-500",
].join(" ");

const contentClassName =
  "h-auto border-t border-slate-200 bg-white px-6 pb-6 text-base";

/**
 * One collapsible section. Each section opens independently, so several can be
 * open at once; stack them to form an accordion.
 */
export function AccordionSection({
  title,
  defaultOpen = false,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <Accordion
      type="single"
      collapsible
      defaultValue={defaultOpen ? ITEM_VALUE : undefined}
    >
      <AccordionItem value={ITEM_VALUE}>
        <AccordionTrigger className={triggerClassName}>
          {title}
        </AccordionTrigger>
        <AccordionContent className={contentClassName}>
          {children}
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
