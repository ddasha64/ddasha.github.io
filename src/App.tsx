import { useEffect, useRef, useState } from 'react';
import { Eraser, Hand } from 'lucide-react';

type Point = { x: number; y: number };

type Stroke = {
  id: number;
  color: string;
  points: Point[];
};

const LEFT_COLOR = '#22c55e';
const RIGHT_COLOR = '#f97316';

export default function App() {
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const strokesRef = useRef<Map<number, Stroke>>(new Map());
  const [activeCount, setActiveCount] = useState(0);

  // Draw the static background: two mirror arcs diverging from center.
  useEffect(() => {
    const canvas = bgCanvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const drawCanvas = drawCanvasRef.current;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const { width, height } = container.getBoundingClientRect();

      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawBackground(ctx, width, height);

      if (drawCanvas) {
        drawCanvas.width = width * dpr;
        drawCanvas.height = height * dpr;
        drawCanvas.style.width = `${width}px`;
        drawCanvas.style.height = `${height}px`;
      }
    };

    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = drawCanvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    canvas.setPointerCapture(e.pointerId);

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const center = rect.width / 2;
    const color = x < center ? LEFT_COLOR : RIGHT_COLOR;

    strokesRef.current.set(e.pointerId, {
      id: e.pointerId,
      color,
      points: [{ x, y }],
    });
    setActiveCount(strokesRef.current.size);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const stroke = strokesRef.current.get(e.pointerId);
    const canvas = drawCanvasRef.current;
    if (!stroke || !canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const last = stroke.points[stroke.points.length - 1];
    stroke.points.push({ x, y });

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    drawSmoothSegment(ctx, stroke);
    void last;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    strokesRef.current.delete(e.pointerId);
    setActiveCount(strokesRef.current.size);
  };

  const clearCanvas = () => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    strokesRef.current.clear();
    setActiveCount(0);
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-slate-950">
      <div ref={containerRef} className="absolute inset-0">
        <canvas ref={bgCanvasRef} className="absolute inset-0" />
        <canvas
          ref={drawCanvasRef}
          className="absolute inset-0 touch-none"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        />
      </div>

      {/* Header */}
      <div className="pointer-events-none absolute left-0 right-0 top-0 flex items-center justify-between p-5">
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-slate-900/70 px-4 py-2.5 backdrop-blur-md ring-1 ring-white/10">
          <Hand className="h-5 w-5 text-sky-400" />
          <div className="leading-tight">
            <p className="text-sm font-semibold text-white">Мультитач-холст</p>
            <p className="text-xs text-slate-400">
              Активных пальцев: {activeCount}
            </p>
          </div>
        </div>

        <button
          onClick={clearCanvas}
          className="pointer-events-auto group flex items-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 to-orange-500 px-5 py-2.5 font-semibold text-white shadow-lg shadow-rose-500/20 ring-1 ring-white/10 transition-all hover:scale-105 hover:shadow-rose-500/40 active:scale-95"
        >
          <Eraser className="h-5 w-5 transition-transform group-hover:-rotate-12" />
          Очистить холст
        </button>
      </div>

      {/* Legend */}
      <div className="pointer-events-none absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-6 rounded-2xl bg-slate-900/70 px-5 py-3 backdrop-blur-md ring-1 ring-white/10">
        <div className="flex items-center gap-2">
          <span
            className="h-4 w-4 rounded-full"
            style={{ backgroundColor: LEFT_COLOR }}
          />
          <span className="text-sm font-medium text-slate-200">
            Левый палец
          </span>
        </div>
        <div className="h-6 w-px bg-white/10" />
        <div className="flex items-center gap-2">
          <span
            className="h-4 w-4 rounded-full"
            style={{ backgroundColor: RIGHT_COLOR }}
          />
          <span className="text-sm font-medium text-slate-200">
            Правый палец
          </span>
        </div>
      </div>
    </div>
  );
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
) {
  ctx.clearRect(0, 0, width, height);

  const cx = width / 2;
  const cy = height / 2;
  const radius = Math.min(width, height) * 0.38;

  // Subtle radial glow from center.
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 1.6);
  glow.addColorStop(0, 'rgba(56, 189, 248, 0.10)');
  glow.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Two mirror arcs diverging from center.
  ctx.lineCap = 'round';
  ctx.lineWidth = 6;

  // Left arc (greenish)
  const gradL = ctx.createLinearGradient(cx, cy, cx - radius, cy - radius);
  gradL.addColorStop(0, 'rgba(34, 197, 94, 0.9)');
  gradL.addColorStop(1, 'rgba(34, 197, 94, 0.2)');
  ctx.strokeStyle = gradL;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, Math.PI * 0.78, Math.PI * 1.22);
  ctx.stroke();

  // Right arc (orange)
  const gradR = ctx.createLinearGradient(cx, cy, cx + radius, cy - radius);
  gradR.addColorStop(0, 'rgba(249, 115, 22, 0.9)');
  gradR.addColorStop(1, 'rgba(249, 115, 22, 0.2)');
  ctx.strokeStyle = gradR;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, Math.PI * 1.78, Math.PI * 2.22);
  ctx.stroke();

  // Center dot
  ctx.fillStyle = 'rgba(148, 163, 184, 0.5)';
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
}

// Draw the latest segment of a stroke using a quadratic curve through the
// midpoint of the last two points for smoothness.
function drawSmoothSegment(ctx: CanvasRenderingContext2D, stroke: Stroke) {
  const pts = stroke.points;
  if (pts.length < 2) return;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 6;
  ctx.strokeStyle = stroke.color;
  ctx.shadowColor = stroke.color;
  ctx.shadowBlur = 12;

  if (pts.length === 2) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[1].x, pts[1].y);
    ctx.stroke();
    return;
  }

  const n = pts.length;
  const p0 = pts[n - 3];
  const p1 = pts[n - 2];
  const p2 = pts[n - 1];
  const mid1 = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
  const mid2 = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };

  ctx.beginPath();
  ctx.moveTo(mid1.x, mid1.y);
  ctx.quadraticCurveTo(p1.x, p1.y, mid2.x, mid2.y);
  ctx.stroke();
}
