"use client";
import { useEffect, useRef } from "react";
import { RefreshCw } from "lucide-react";
import type { Gender } from "@/types/patient";
import { Button } from "@/components/ui/button";
import { useMachine } from "@/lib/machines/machine";
import { imageLoadMachine } from "@/lib/machines/imageLoad";

// Lowest values printed on the chart axes; anything below plots off-chart.
const MIN_HEIGHT_CM = 80;
const MIN_WEIGHT_KG = 10;

// Lowest values printed on the chart axes; anything below plots off-chart.
const MIN_HEIGHT_CM = GROWTH_CHART_MIN_HEIGHT_CM;
const MIN_WEIGHT_KG = GROWTH_CHART_MIN_WEIGHT_KG;

type ChartConfig = {
  src: string;
  xOrigin: number;
  xStep: number;
  weightOrigin: number;
  weightScale: number;
  heightOrigin: number;
  heightScale: number;
};

// Pixel offsets calibrated to each printed chart.
const CHART_CONFIG = {
  male: {
    src: "/boyhwgraph.png",
    xOrigin: 95,
    xStep: 23.5,
    weightOrigin: 765,
    weightScale: 4.52,
    heightOrigin: 607,
    heightScale: 4.52,
  },
  female: {
    src: "/girlhwgraph.png",
    xOrigin: 115,
    xStep: 22.67,
    weightOrigin: 742,
    weightScale: 4.25,
    heightOrigin: 593,
    heightScale: 4.25,
  },
} as const satisfies Record<Gender, ChartConfig>;

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawCross(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  color: string,
  size = 3,
) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - size, cy - size);
  ctx.lineTo(cx + size, cy + size);
  ctx.stroke();
  ctx.moveTo(cx + size, cy - size);
  ctx.lineTo(cx - size, cy + size);
  ctx.stroke();
}

function drawLabel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  text: string,
  color: string,
  crossSize = 3,
) {
  const W = 75,
    H = 25,
    R = 5;
  const x = cx + crossSize;
  const y = cy - crossSize - H / 2;

  ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
  drawRoundedRect(ctx, x, y, W, H, R);
  ctx.fill();

  ctx.fillStyle = color;
  ctx.font = "14px Arial";
  ctx.fillText(text, x + 5, cy - crossSize);
}

type Props = {
  age: number;
  height: number | null;
  weight: number | null;
  gender: Gender;
};

export function HeightWeightChart({ age, height, weight, gender }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [image, send] = useMachine(imageLoadMachine);
  const attempt = image.attempt;

  const hasValues =
    height !== null && weight !== null && !isNaN(height) && !isNaN(weight);
  const inRange =
    hasValues &&
    height >= GROWTH_CHART_MIN_HEIGHT_CM &&
    weight >= GROWTH_CHART_MIN_WEIGHT_KG;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !inRange) return;

    const config = CHART_CONFIG[gender];
    // The age axis starts at 2.
    const xPixel = config.xOrigin + (age - 2) * config.xStep;
    const weightPixel =
      config.weightOrigin - (weight - MIN_WEIGHT_KG) * config.weightScale;
    const heightPixel =
      config.heightOrigin - (height - MIN_HEIGHT_CM) * config.heightScale;

    const chartImage = new Image();
    // Required so drawImage doesn't taint the canvas if the asset moves to a CDN.
    chartImage.crossOrigin = "anonymous";
    // A retry asks again rather than reusing a failed response.
    chartImage.src = attempt ? `${config.src}?retry=${attempt}` : config.src;
    chartImage.onload = () => {
      send({ type: "loaded", attempt });
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(chartImage, 0, 0);
      drawCross(ctx, xPixel, weightPixel, "red");
      drawLabel(ctx, xPixel, weightPixel, `${weight} kg`, "red");
      drawCross(ctx, xPixel, heightPixel, "blue");
      drawLabel(ctx, xPixel, heightPixel, `${height} cm`, "blue");
    };
    chartImage.onerror = () => send({ type: "failed", attempt });

    return () => {
      chartImage.onload = null;
      chartImage.onerror = null;
    };
  }, [age, weight, height, gender, inRange, attempt, send]);

  if (!hasValues) {
    return (
      <p className="text-sm text-muted-foreground">
        Enter height and weight to plot the growth chart.
      </p>
    );
  }

  if (!inRange) {
    return (
      <p className="text-sm text-slate-500">
        Growth chart only plots heights from {GROWTH_CHART_MIN_HEIGHT_CM} cm and
        weights from {GROWTH_CHART_MIN_WEIGHT_KG} kg.
      </p>
    );
  }

  return (
    <>
      {image.status === "failed" ? (
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          Growth chart could not be loaded.
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => send({ type: "retry" })}
          >
            <RefreshCw aria-hidden />
            Try again
          </Button>
        </p>
      ) : null}
      {/* Kept mounted while failed so a retry has a canvas to draw on.
          Dimensions must match the PNG so drawImage fills it exactly. */}
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`Growth chart: ${height} cm and ${weight} kg at age ${age}`}
        width={600}
        height={800}
        hidden={image.status === "failed"}
        className="w-full h-auto"
      />
    </>
  );
}
