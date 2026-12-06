import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HeightWeightChart } from "@/components/vitals/HeightWeightChart";

/** Images the chart created, newest last; the test decides how each loads. */
let images: {
  src: string;
  onload: (() => void) | null;
  onerror: (() => void) | null;
}[];

beforeEach(() => {
  images = [];
  vi.stubGlobal(
    "Image",
    class {
      src = "";
      crossOrigin = "";
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor() {
        images.push(this);
      }
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    clearRect: vi.fn(),
    drawImage: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    quadraticCurveTo: vi.fn(),
    closePath: vi.fn(),
    fill: vi.fn(),
    fillText: vi.fn(),
  } as unknown as CanvasRenderingContext2D);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("offers a retry when the chart image fails, and draws once it loads", async () => {
  const user = userEvent.setup();
  render(<HeightWeightChart age={8} height={120} weight={25} gender="male" />);
  expect(images).toHaveLength(1);

  act(() => images[0].onerror?.());
  expect(
    screen.getByText("Growth chart could not be loaded."),
  ).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Try again" }));
  // A new request, not the failed one again.
  expect(images).toHaveLength(2);
  expect(images[1].src).toContain("retry=1");

  act(() => images[1].onload?.());
  expect(
    screen.queryByText("Growth chart could not be loaded."),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("img", { name: /Growth chart/ })).toBeVisible();
});
