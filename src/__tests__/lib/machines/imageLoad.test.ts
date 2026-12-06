import { runMachine } from "@/lib/machines/machine";
import {
  imageLoadMachine,
  type ImageLoadEvent,
  type ImageLoadState,
} from "@/lib/machines/imageLoad";

const run = (events: ImageLoadEvent[]) => runMachine(imageLoadMachine, events);

describe("imageLoad machine", () => {
  test.each<[string, ImageLoadEvent[], ImageLoadState]>([
    ["starts loading", [], { status: "loading", attempt: 0 }],
    [
      "loads",
      [{ type: "loaded", attempt: 0 }],
      { status: "loaded", attempt: 0 },
    ],
    [
      "fails",
      [{ type: "failed", attempt: 0 }],
      { status: "failed", attempt: 0 },
    ],
    [
      "retries a failure as a new attempt",
      [{ type: "failed", attempt: 0 }, { type: "retry" }],
      { status: "loading", attempt: 1 },
    ],
    [
      "loads on the retry",
      [
        { type: "failed", attempt: 0 },
        { type: "retry" },
        { type: "loaded", attempt: 1 },
      ],
      { status: "loaded", attempt: 1 },
    ],
  ])("%s", (_name, events, expected) => {
    expect(run(events)).toEqual(expected);
  });

  test("ignores a late answer from an earlier attempt, and retry unless failed", () => {
    const retrying = run([{ type: "failed", attempt: 0 }, { type: "retry" }]);
    expect(
      imageLoadMachine.transition(retrying, { type: "failed", attempt: 0 }),
    ).toBe(retrying);
    expect(imageLoadMachine.transition(retrying, { type: "retry" })).toBe(
      retrying,
    );
    const loaded = run([{ type: "loaded", attempt: 0 }]);
    expect(
      imageLoadMachine.transition(loaded, { type: "loaded", attempt: 0 }),
    ).toBe(loaded);
  });
});
