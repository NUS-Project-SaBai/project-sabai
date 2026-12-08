import type { LowVisionAnswers } from "@/lib/utils/lowVision";
import { useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  CHART_LINES,
  formatReading,
  GUIDE_START,
  guideAdvance,
  guideProgress,
  modifierLimits,
  PINHOLE_THRESHOLD,
  pinholeResult,
  type ChartDirection,
  type GuideEvent,
  type GuideResults,
  type GuideState,
} from "@/lib/utils/snellenGuide";

// SVG E points right; positive CSS rotations turn it clockwise.
const DIRECTION_ROTATION: Record<ChartDirection, number> = {
  right: 0,
  down: 90,
  left: 180,
  up: 270,
};
const SIZES = [60, 46, 36, 29, 23, 21, 18, 14, 12, 11];
const CHART_ROWS = CHART_LINES.map((line, row) => ({
  ...line,
  size: SIZES[row],
  turns: line.directions.map((direction) => DIRECTION_ROTATION[direction]),
}));

const LOW_VISION = {
  fingers: {
    title: "Counting fingers",
    todo: "Hold up fingers 1 metre away from the patient and ask how many fingers are up.",
    say: "How many fingers am I holding up?",
    question: "Did the patient count the fingers correctly?",
    yes: "Yes, check hand movement",
    no: "No, check hand movement",
  },
  hand: {
    title: "Hand movement",
    todo: "Move your hand in front of the eye being tested and ask whether the patient can see movement.",
    say: "Is my hand moving or still?",
    question: "Can the patient tell when the hand is moving?",
    yes: "Yes, check light perception",
    no: "No, check light perception",
  },
  light: {
    title: "Light perception",
    todo: "Use a pen torch to shine light into the eye being tested. Keep the other eye covered.",
    say: "Tell me when the light is on.",
    question: "Can the patient tell when the light is on?",
    yes: "Yes, light perceived",
    no: "No, light not perceived",
  },
} as const;

const REVIEW_ROWS = [
  { eye: "right", label: "Right eye" },
  { eye: "left", label: "Left eye" },
] as const;

const keysFor = (eye: "right" | "left") =>
  ({
    acuity: `${eye}EyeDegree`,
    pinhole: `${eye}EyePinhole`,
  }) as const;

function SayToPatient({ children }: { children: ReactNode }) {
  return (
    <p className="border-l-4 border-primary bg-muted px-3 py-2">
      <span className="block text-xs font-semibold text-muted-foreground">
        Say to the patient
      </span>
      {children}
    </p>
  );
}

/** Only eyes that were measured are written back; a skipped eye keeps what the form had. */
function measuredValues(results: GuideResults): Partial<GuideResults> {
  const values: Partial<GuideResults> = {};
  for (const { eye } of REVIEW_ROWS) {
    const keys = keysFor(eye);
    if (!results[keys.acuity]) continue;
    values[keys.acuity] = results[keys.acuity];
    values[keys.pinhole] = results[keys.pinhole];
    values.lowVision = {
      ...values.lowVision,
      [eye]: results.lowVision?.[eye] ?? null,
    };
  }
  return values;
}

function LowVisionReview({ answers }: { answers?: LowVisionAnswers | null }) {
  if (!answers) return null;
  return (
    <span className="block text-xs font-normal">
      CF:{" "}
      {answers.fingers === null
        ? "Not recorded"
        : answers.fingers
          ? "Yes"
          : "No"}{" "}
      · HM:{" "}
      {answers.hand === null ? "Not recorded" : answers.hand ? "Yes" : "No"} ·
      LP:{" "}
      {answers.light === null ? "Not recorded" : answers.light ? "Yes" : "No"}
    </span>
  );
}

/**
 * Optional step-by-step visual acuity test. Walks the tester through the
 * right eye then the left (unaided reading, low-vision checks, pinhole when
 * needed) with a tappable chart, and hands the readings back to the eyesight
 * form. Nothing is saved here: the form stays editable and is saved as usual.
 */
export function SnellenGuide({
  current,
  afterGlasses = false,
  onApply,
  onClose,
}: {
  /** What the form holds now, to show what a reading would replace. */
  current: GuideResults;
  /** Measure corrected acuity with the fitted glasses, without a pinhole step. */
  afterGlasses?: boolean;
  onApply: (values: Partial<GuideResults>) => void;
  onClose: () => void;
}) {
  const [state, setState] = useState<GuideState>(GUIDE_START);
  const [history, setHistory] = useState<GuideState[]>([]);
  /** Chart line picked on the current step (not recorded until confirmed). */
  const [pickedLine, setPickedLine] = useState<number | null>(null);
  /**
   * E indices tapped for the ±i fine-tune: misses on the picked line, or
   * extras read on the next line. Mutually exclusive, matching the old radios.
   */
  const [adjust, setAdjust] = useState<{
    kind: "miss" | "plus";
    indices: number[];
  } | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const adjustRef = useRef<HTMLDivElement>(null);

  const { step } = state;
  const eye = "eye" in step ? step.eye : null;
  const eyeName = eye === "left" ? "Left" : "Right";
  const otherEyeName = eye === "left" ? "right" : "left";
  const progress = guideProgress(step);
  const unaided = eye ? state.results[keysFor(eye).acuity] : "";
  const pickedIndex =
    pickedLine === null
      ? -1
      : CHART_LINES.findIndex((line) => line.denominator === pickedLine);
  const nextLine =
    pickedIndex >= 0 ? (CHART_LINES[pickedIndex + 1] ?? null) : null;
  const modifier =
    adjust == null
      ? 0
      : adjust.kind === "miss"
        ? -adjust.indices.length
        : adjust.indices.length;
  const markedIndices = new Set(adjust?.indices ?? []);

  /** Shows a step from its top: the dialog keeps its scroll position otherwise. */
  function show(next: GuideState) {
    setState(next);
    setPickedLine(null);
    setAdjust(null);
    requestAnimationFrame(() => bodyRef.current?.scrollTo?.({ top: 0 }));
  }

  function send(event: GuideEvent) {
    let next = guideAdvance(state, event);
    if (next === state) return;
    if (afterGlasses && next.step.kind === "pinhole")
      next = guideAdvance(next, { type: "skip" });
    setHistory((previous) => [...previous, state]);
    show(next);
  }

  function back() {
    const previous = history.at(-1);
    if (!previous) return;
    setHistory(history.slice(0, -1));
    show(previous);
  }

  function restart() {
    setHistory([]);
    show(GUIDE_START);
  }

  function pick(denominator: number) {
    setPickedLine(denominator);
    setAdjust(null);
    // On a phone the reading status sits below the chart.
    requestAnimationFrame(() =>
      adjustRef.current?.scrollIntoView?.({ block: "nearest" }),
    );
  }

  /** Toggle an E as a miss on the picked line or an extra on the next line. */
  function toggleE(denominator: number, index: number) {
    const onNext = nextLine !== null && denominator === nextLine.denominator;

    // A tap on any other line starts a new base reading from that line.
    if (pickedLine !== denominator && !onNext) {
      const { minus } = modifierLimits(denominator);
      setPickedLine(denominator);
      setAdjust(minus > 0 ? { kind: "miss", indices: [index] } : null);
      requestAnimationFrame(() =>
        adjustRef.current?.scrollIntoView?.({ block: "nearest" }),
      );
      return;
    }

    if (denominator === pickedLine) {
      const { minus } = modifierLimits(denominator);
      if (minus === 0) return;
      setAdjust((previous) => {
        if (previous?.kind !== "miss") {
          return { kind: "miss", indices: [index] };
        }
        if (previous.indices.includes(index)) {
          const indices = previous.indices.filter((i) => i !== index);
          return indices.length > 0 ? { kind: "miss", indices } : null;
        }
        if (previous.indices.length >= minus) return previous;
        return { kind: "miss", indices: [...previous.indices, index] };
      });
      return;
    }

    // Extras the patient got on the failed next line → +i.
    const { plus } = modifierLimits(pickedLine!);
    if (plus === 0) return;
    setAdjust((previous) => {
      if (previous?.kind !== "plus") {
        return { kind: "plus", indices: [index] };
      }
      if (previous.indices.includes(index)) {
        const indices = previous.indices.filter((i) => i !== index);
        return indices.length > 0 ? { kind: "plus", indices } : null;
      }
      if (previous.indices.length >= plus) return previous;
      return { kind: "plus", indices: [...previous.indices, index] };
    });
  }

  /** The reading the picked line and adjustment describe, e.g. "6/9-1". */
  const reading =
    pickedLine === null ? "" : formatReading(pickedLine, modifier);
  /** What the pinhole step would record ("NI" when it is no better). */
  const pinholeOutcome = reading ? pinholeResult(unaided, reading) : "";

  const lowVision =
    step.kind === "fingers" || step.kind === "hand" || step.kind === "light"
      ? LOW_VISION[step.kind]
      : null;

  const toApply = measuredValues(state.results);
  const nothingMeasured = Object.keys(toApply).length === 0;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden bg-card p-0 sm:max-w-2xl">
        <DialogHeader className="shrink-0 gap-0.5 border-b border-border bg-muted py-2.5 pr-12 pl-4 text-left">
          <DialogTitle className="text-base font-bold text-foreground">
            {afterGlasses
              ? "Guided vision test after glasses"
              : "Guided vision test"}
          </DialogTitle>
          <DialogDescription className="text-xs">
            Step {progress.position} of {progress.total}: {progress.label}
          </DialogDescription>
        </DialogHeader>

        {/* Announces each new step to screen readers. */}
        <div
          ref={bodyRef}
          aria-live="polite"
          className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-4 text-sm"
        >
          {step.kind === "setup" ? (
            <>
              <h3 className="text-base font-bold text-foreground">
                Before you start
              </h3>
              {afterGlasses && (
                <p className="font-semibold">
                  The patient must wear the fitted glasses throughout this test.
                  Results go into the after-glasses fields.
                </p>
              )}
              <ol className="flex list-decimal flex-col gap-1.5 pl-5">
                <li>
                  Seat or stand the patient <strong>3 metres</strong> from the
                  tumbling-E chart, with the chart at eye level and well lit.
                </li>
                <li>
                  Have something to cover one eye (an occluder or the
                  patient&apos;s own palm)
                  {afterGlasses ? (
                    "."
                  ) : (
                    <>
                      {" "}
                      and a <strong>pinhole</strong>.
                    </>
                  )}
                </li>
                <li>
                  Teach the task on the biggest E: the patient points their
                  fingers the same way the legs of the E point (up, down, left
                  or right).
                </li>
                <li>
                  Test the <strong>right eye first</strong>, then the left. The
                  covered eye stays open and is not pressed on.
                </li>
              </ol>
              <p className="text-xs text-muted-foreground">
                You will be asked what the patient could read; the readings are
                written into the form in the correct notation for you to check
                before saving.
              </p>
            </>
          ) : step.kind === "acuity" || step.kind === "pinhole" ? (
            <>
              <h3 className="text-base font-bold text-foreground">
                {eyeName} eye:{" "}
                {step.kind === "acuity" ? "visual acuity" : "pinhole"}
              </h3>
              <ol className="flex list-decimal flex-col gap-1 pl-5">
                {step.kind === "acuity" ? (
                  <>
                    <li>
                      Cover the patient&apos;s <strong>{otherEyeName}</strong>{" "}
                      eye.
                    </li>
                    <li>
                      Point to each line from the top and let the patient show
                      which way every E points.
                    </li>
                    <li>
                      Stop at the first line where they get more than half
                      wrong.
                    </li>
                  </>
                ) : (
                  <>
                    <li>
                      The {otherEyeName} eye stays covered. This eye read{" "}
                      <strong className="font-mono">{unaided}</strong>, which is
                      worse than {PINHOLE_THRESHOLD}, so repeat the test through
                      the <strong>pinhole</strong>.
                    </li>
                    <li>
                      The patient holds the pinhole close to the{" "}
                      {eyeName.toLowerCase()} eye and reads the chart again from
                      the top.
                    </li>
                  </>
                )}
              </ol>
              <SayToPatient>
                {step.kind === "acuity"
                  ? "“Show me with your hand which way the legs of each E are pointing.”"
                  : "“Look through the small hole and show me the E’s again.”"}
              </SayToPatient>

              <div>
                <p
                  id={`chart-label-${step.kind}`}
                  className="mb-1 font-semibold"
                >
                  Tap the lowest line the patient read half or more of. Then tap
                  any E&apos;s they missed on that line, or any they got on the
                  next line.
                </p>
                <div
                  role="group"
                  aria-labelledby={`chart-label-${step.kind}`}
                  className="border border-border bg-white"
                >
                  {CHART_ROWS.map((row) => {
                    const picked = pickedLine === row.denominator;
                    const isNext =
                      nextLine !== null &&
                      row.denominator === nextLine.denominator;
                    const faded =
                      pickedLine !== null &&
                      row.denominator < pickedLine &&
                      !isNext;
                    const markKind = picked ? "miss" : isNext ? "plus" : null;
                    return (
                      <div
                        key={row.denominator}
                        data-line={row.denominator}
                        onClick={() => pick(row.denominator)}
                        className={cn(
                          "flex min-h-11 w-full cursor-pointer items-center gap-2 border-b border-border px-2 py-1 last:border-b-0 hover:bg-accent/40 sm:gap-3 sm:px-3 sm:py-1.5",
                          picked &&
                            "bg-primary/10 outline-2 -outline-offset-2 outline-primary hover:bg-primary/10",
                          isNext && adjust?.kind === "plus" && "bg-accent/60",
                        )}
                      >
                        <button
                          type="button"
                          aria-pressed={picked}
                          aria-label={`Line 6/${row.denominator}`}
                          onClick={(event) => {
                            event.stopPropagation();
                            pick(row.denominator);
                          }}
                          className={cn(
                            "flex min-h-11 w-14 shrink-0 cursor-pointer items-center justify-center rounded-md font-mono text-sm font-bold text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                            picked && "bg-primary/15",
                          )}
                        >
                          6/{row.denominator}
                        </button>
                        <span
                          className={cn(
                            "flex min-w-0 flex-1 flex-wrap items-center justify-center text-black transition-opacity motion-reduce:transition-none",
                            faded && "opacity-25",
                          )}
                          style={{ gap: Math.max(4, row.size * 0.35) }}
                        >
                          {row.turns.map((turn, i) => {
                            const marked =
                              markKind !== null &&
                              adjust?.kind === markKind &&
                              markedIndices.has(i);
                            const label =
                              markKind === "miss"
                                ? `Missed E ${i + 1} on line 6/${row.denominator}`
                                : markKind === "plus"
                                  ? `Extra E ${i + 1} on next line 6/${row.denominator}`
                                  : `E ${i + 1} on line 6/${row.denominator}`;
                            return (
                              <button
                                key={`${row.denominator}-${i}-${turn}`}
                                type="button"
                                aria-pressed={marked}
                                aria-label={label}
                                disabled={faded}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  toggleE(row.denominator, i);
                                }}
                                className={cn(
                                  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-md p-1 text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default",
                                  faded
                                    ? "cursor-default"
                                    : "cursor-pointer hover:bg-accent",
                                  marked &&
                                    markKind === "miss" &&
                                    "bg-destructive/15 text-destructive outline-2 -outline-offset-2 outline-destructive",
                                  marked &&
                                    markKind === "plus" &&
                                    "bg-primary/20 text-primary outline-2 -outline-offset-2 outline-primary",
                                )}
                              >
                                <svg
                                  viewBox="0 0 5 5"
                                  width={row.size}
                                  height={row.size}
                                  className="shrink-0"
                                  style={{
                                    transform: `rotate(${turn}deg)`,
                                  }}
                                >
                                  <path
                                    d="M0 0H5V1H1V2H5V3H1V4H5V5H0Z"
                                    fill="currentColor"
                                  />
                                </svg>
                              </button>
                            );
                          })}
                        </span>
                        <Check
                          aria-hidden
                          className={cn(
                            "size-4 shrink-0 text-primary",
                            (pickedLine === null || faded || isNext) &&
                              "invisible",
                          )}
                        />
                      </div>
                    );
                  })}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Go by the line labels: the number of E&apos;s on each line of
                  your printed chart may differ from this picture.
                </p>
              </div>

              {pickedLine !== null ? (
                <div ref={adjustRef}>
                  <p role="status">
                    {step.kind === "pinhole" && pinholeOutcome === "NI" ? (
                      <>
                        <span className="font-mono font-bold">{reading}</span>{" "}
                        is no better than{" "}
                        <span className="font-mono font-bold">{unaided}</span>{" "}
                        without the pinhole, so this is recorded as{" "}
                        <span className="font-mono font-bold">NI</span> (no
                        improvement).
                      </>
                    ) : (
                      <>
                        Will record{" "}
                        <span className="font-mono text-base font-bold text-foreground">
                          {reading}
                        </span>
                        {adjust?.kind === "miss" ? (
                          <span className="text-muted-foreground">
                            {" "}
                            ({adjust.indices.length} missed on this line)
                          </span>
                        ) : adjust?.kind === "plus" ? (
                          <span className="text-muted-foreground">
                            {" "}
                            ({adjust.indices.length} on the next line)
                          </span>
                        ) : (
                          <span className="text-muted-foreground">
                            {" "}
                            (whole line)
                          </span>
                        )}
                      </>
                    )}
                  </p>
                </div>
              ) : null}
            </>
          ) : lowVision ? (
            <>
              <h3 className="text-base font-bold text-foreground">
                {eyeName} eye: {lowVision.title}
              </h3>
              <p>
                The patient could not read the top line. Keep the {otherEyeName}{" "}
                eye covered.
              </p>
              <p>{lowVision.todo}</p>
              <SayToPatient>“{lowVision.say}”</SayToPatient>
              <p className="font-semibold">{lowVision.question}</p>
              <div className="flex flex-wrap gap-2 max-sm:*:flex-1">
                <Button
                  size="lg"
                  onClick={() => send({ type: "answer", yes: true })}
                >
                  {lowVision.yes}
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => send({ type: "answer", yes: false })}
                >
                  {lowVision.no}
                </Button>
              </div>
            </>
          ) : (
            <>
              <h3 className="text-base font-bold text-foreground">
                Check the readings
              </h3>
              <table className="w-full border border-border text-left">
                <thead className="bg-muted text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-1.5 font-semibold">
                      Eye
                    </th>
                    <th scope="col" className="px-3 py-1.5 font-semibold">
                      Visual acuity
                    </th>
                    <th scope="col" className="px-3 py-1.5 font-semibold">
                      Pinhole
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {REVIEW_ROWS.map(({ eye: side, label }) => {
                    const keys = keysFor(side);
                    const measured = keys.acuity in toApply;
                    const cell = (
                      key: Exclude<keyof GuideResults, "lowVision">,
                      blank: string,
                    ) => {
                      const value = measured
                        ? state.results[key]
                        : (current[key] ?? "");
                      const replaces =
                        measured &&
                        current[key] &&
                        current[key] !== state.results[key]
                          ? current[key]
                          : "";
                      return (
                        <td key={key} className="px-3 py-2">
                          {value ? (
                            <span className="font-mono text-base font-bold">
                              {value}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">
                              {measured ? blank : "Not recorded"}
                            </span>
                          )}
                          {replaces ? (
                            <span className="block text-xs text-warning">
                              Replaces{" "}
                              <span className="font-mono">{replaces}</span> in
                              the form
                            </span>
                          ) : null}
                        </td>
                      );
                    };
                    return (
                      <tr
                        key={side}
                        className="border-t border-border align-top"
                      >
                        <th scope="row" className="px-3 py-2 font-semibold">
                          {label}
                          <LowVisionReview
                            answers={state.results.lowVision?.[side]}
                          />
                          {measured ? null : (
                            <span className="block text-xs font-normal text-muted-foreground">
                              Skipped, form left as it is
                            </span>
                          )}
                        </th>
                        {cell(keys.acuity, "–")}
                        {cell(keys.pinhole, "Not needed")}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="text-xs text-muted-foreground">
                Filling the form does not save it. You can still edit every
                field, then press Save Records.
              </p>
            </>
          )}
        </div>

        <DialogFooter className="m-0 shrink-0 flex-row flex-wrap justify-end gap-2 border-t border-border bg-muted px-4 py-2.5 max-sm:*:flex-1">
          {history.length > 0 ? (
            <Button variant="outline" className="sm:mr-auto" onClick={back}>
              <ArrowLeft aria-hidden />
              Back
            </Button>
          ) : null}
          {step.kind === "setup" ? (
            <Button onClick={() => send({ type: "start" })}>
              Start with the right eye
              <ArrowRight aria-hidden />
            </Button>
          ) : step.kind === "acuity" ? (
            <>
              <Button variant="outline" onClick={() => send({ type: "skip" })}>
                Skip this eye
              </Button>
              <Button
                variant="outline"
                onClick={() => send({ type: "cannotRead" })}
              >
                Cannot read the top line
              </Button>
              <Button
                disabled={!reading}
                onClick={() => send({ type: "read", value: reading })}
              >
                {reading ? `Record ${reading}` : "Pick a line"}
                <ArrowRight aria-hidden />
              </Button>
            </>
          ) : step.kind === "pinhole" ? (
            <>
              <Button variant="outline" onClick={() => send({ type: "skip" })}>
                Skip pinhole
              </Button>
              <Button
                variant="outline"
                onClick={() => send({ type: "noImprovement" })}
              >
                No improvement (NI)
              </Button>
              <Button
                disabled={!reading}
                onClick={() => send({ type: "read", value: reading })}
              >
                {reading ? `Record ${pinholeOutcome}` : "Pick a line"}
                <ArrowRight aria-hidden />
              </Button>
            </>
          ) : step.kind === "review" ? (
            <>
              <Button variant="outline" onClick={restart}>
                Start over
              </Button>
              <Button
                disabled={nothingMeasured}
                onClick={() => onApply(toApply)}
              >
                <Check aria-hidden />
                Fill in the form
              </Button>
            </>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
