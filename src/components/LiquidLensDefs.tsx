import { useEffect, useState } from 'react';

interface LensMapConfig {
  id: string;
  width: number;
  height: number;
  borderRadius: number;
  bevel: number;
  power: number;
  scale: number;
}

const LENS_CONFIGS: LensMapConfig[] = [
  {
    id: 'liquid-lens-capsule',
    width: 256,
    height: 96,
    borderRadius: 48,
    bevel: 26,
    power: 2.0,
    scale: 28,
  },
  {
    id: 'liquid-lens-card',
    width: 256,
    height: 256,
    borderRadius: 34,
    bevel: 32,
    power: 2.1,
    scale: 26,
  },
  {
    id: 'liquid-lens-button',
    width: 192,
    height: 96,
    borderRadius: 48,
    bevel: 26,
    power: 1.85,
    scale: 20,
  },
];

/**
 * Generates a pure optical displacement map (no color shift, no blur).
 * Center stays completely flat (128, 128). Only the curved rim and corners
 * bend the image beneath the glass like a clear physical lens.
 */
function buildLensMapDataUrl({
  width,
  height,
  borderRadius,
  bevel,
  power,
}: LensMapConfig): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const img = ctx.createImageData(width, height);
  const data = img.data;

  const halfW = width * 0.5;
  const halfH = height * 0.5;
  const r = Math.min(borderRadius, halfW, halfH);
  const innerW = halfW - r;
  const innerH = halfH - r;

  for (let y = 0; y < height; y++) {
    const py = y + 0.5 - halfH;
    const ay = Math.abs(py);
    const qy = ay - innerH;

    for (let x = 0; x < width; x++) {
      const px = x + 0.5 - halfW;
      const ax = Math.abs(px);
      const qx = ax - innerW;

      const ox = Math.max(qx, 0);
      const oy = Math.max(qy, 0);
      const outsideDist = Math.hypot(ox, oy);
      const insideDist = Math.min(Math.max(qx, qy), 0);
      const sdf = outsideDist + insideDist - r;

      const d = -sdf;
      let dx = 0;
      let dy = 0;

      if (d <= bevel) {
        let nx = 0;
        let ny = 0;

        if (qx > 0 && qy > 0) {
          const len = Math.hypot(qx, qy) || 1;
          nx = (qx / len) * Math.sign(px);
          ny = (qy / len) * Math.sign(py);
        } else if (qx > qy) {
          nx = Math.sign(px);
          ny = 0;
        } else {
          nx = 0;
          ny = Math.sign(py);
        }

        // Smooth lens curvature peaking cleanly at the rounded corners & rim
        const t = Math.max(0, Math.min(1, 1 - Math.max(0, d) / bevel));
        const cornerBoost = qx > 0 && qy > 0 ? 1.2 : 0.72;
        const magnitude = Math.min(1, Math.pow(t, power) * cornerBoost);
        dx = nx * magnitude;
        dy = ny * magnitude;
      }

      const idx = (y * width + x) * 4;
      data[idx] = Math.round(128 + dx * 127);
      data[idx + 1] = Math.round(128 + dy * 127);
      data[idx + 2] = 128;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL('image/png');
}

export function LiquidLensDefs() {
  const [maps, setMaps] = useState<Record<string, string>>({});

  useEffect(() => {
    const generated: Record<string, string> = {};
    for (const cfg of LENS_CONFIGS) {
      generated[cfg.id] = buildLensMapDataUrl(cfg);
    }
    setMaps(generated);
  }, []);

  if (Object.keys(maps).length === 0) return null;

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none fixed h-0 w-0 overflow-hidden"
      style={{ position: 'fixed', width: 0, height: 0, top: 0, left: 0 }}
    >
      <defs>
        {LENS_CONFIGS.map((cfg) => {
          const href = maps[cfg.id];
          if (!href) return null;

          return (
            <filter
              key={cfg.id}
              id={cfg.id}
              x="0%"
              y="0%"
              width="100%"
              height="100%"
              colorInterpolationFilters="sRGB"
            >
              <feImage
                href={href}
                result="lensMap"
                x="0%"
                y="0%"
                width="100%"
                height="100%"
                preserveAspectRatio="none"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="lensMap"
                scale={cfg.scale}
                xChannelSelector="R"
                yChannelSelector="G"
              />
            </filter>
          );
        })}
      </defs>
    </svg>
  );
}
