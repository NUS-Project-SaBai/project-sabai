import { useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";

interface TruncatedTextProps {
  text: string;
}

/**
 * Shows text on one line. Text that does not fit is cut off and ends in a
 * blue "…" tag, and becomes a button: click it to show the full text, click
 * again to cut it off.
 */
export default function TruncatedText({ text }: TruncatedTextProps) {
  const containerRef = useRef<HTMLSpanElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [isTruncated, setIsTruncated] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  // Compare the text's full width with the whole container, not with the
  // space left beside the "…" tag, so text that fits again after a resize
  // stops being cut off. While expanded the text wraps, so skip measuring.
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container || isExpanded) return;
    const measure = () =>
      setIsTruncated(
        (textRef.current?.scrollWidth ?? 0) > container.clientWidth,
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => observer.disconnect();
  }, [text, isExpanded]);

  return (
    <span ref={containerRef} className="block w-full">
      {isTruncated || isExpanded ? (
        // The text is clipped rather than given a CSS ellipsis, because a
        // CSS ellipsis takes the text colour and cannot be styled on its own.
        <button
          type="button"
          aria-expanded={isExpanded}
          title={isExpanded ? undefined : text}
          onClick={() => setIsExpanded((expanded) => !expanded)}
          className="group flex w-full cursor-pointer items-center text-left"
        >
          <span
            ref={textRef}
            className={clsx(
              "min-w-0",
              isExpanded
                ? "whitespace-normal wrap-anywhere"
                : "overflow-hidden whitespace-nowrap",
            )}
          >
            {text}
          </span>
          {!isExpanded && (
            <span
              aria-hidden="true"
              className="ml-1 shrink-0 rounded bg-blue-100 px-1 font-bold leading-4 text-blue-700 group-hover:bg-blue-200"
            >
              …
            </span>
          )}
        </button>
      ) : (
        <span ref={textRef} className="block truncate">
          {text}
        </span>
      )}
    </span>
  );
}
