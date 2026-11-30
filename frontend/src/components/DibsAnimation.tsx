import { useEffect, useState } from "react";

// The Dibs loading animation, ported from the design canvas.
// "ibs" is Fraunces SemiBold, outlined and sized so its cap height matches the drawn D.
// Timeline (seconds, loops every 6.2):
//   0.0–0.5  "Dibs" rests
//   0.5–1.1  "ibs" fades while the D tips over to the left and becomes a small cloche
//   1.1–1.35 it lands on the plate with a little bounce and impact lines
//   1.5–2.2  plate and cloche slide right and grow over where the word was
//   2.4–2.9  the cloche rattles; 2.9–3.4 it pops open, revealing "Dibs"
//   3.8–4.4  the lid floats away; 4.4–5.0 the plate tucks away; 5.0–6.2 rest

const LOOP = 6.2;
const HALF = 11.4; // half the stroke width
const K = 0.5523; // bezier constant for a quarter ellipse

const D = { w: 41.0, h: 67.05, s: 27.15 }; // the D (same shape as the dome, turned 90°)
const S = { w: 62, h: 57.2, s: 13.6 }; // small cloche the D becomes
const C = { w: 182, h: 168, s: 40 }; // full cloche over the word
const PIVOT = { x: 6, y: 321.3 }; // the D tips over on its bottom-left corner
const BASE_Y = 309.9;
const LAND_X = PIVOT.x - S.w - HALF;
const CENTER_X = 156.2; // centre of the word "Dibs"

const IBS_PATH =
  "M136.02-67.52L136.02-67.52L136.02-11.98Q136.02-9.66 136.65-8.57Q137.29-7.49 138.64-7.04L138.64-7.04L141.48-6.29Q142.90-5.84 143.58-5.05Q144.25-4.27 144.25-3.07L144.25-3.07Q144.25-1.65 143.28-0.82Q142.31 0 140.13 0L140.13 0L110.64 0Q108.55 0 107.57-0.82Q106.60-1.65 106.60-3.07L106.60-3.07Q106.60-4.19 107.27-4.98Q107.95-5.76 109.37-6.29L109.37-6.29L112.29-7.04Q113.64-7.56 114.27-8.61Q114.91-9.66 114.91-11.98L114.91-11.98L114.91-54.87Q114.91-56.82 114.35-57.64Q113.79-58.46 112.51-58.69L112.51-58.69L108.55-58.99Q107.20-59.29 106.60-59.96Q106-60.63 106-61.68L106-61.68Q106-62.95 106.71-63.70Q107.42-64.45 109.44-65.20L109.44-65.20L123.37-70.29Q126.29-71.34 128.05-71.79Q129.80-72.24 131.00-72.24L131.00-72.24Q133.55-72.24 134.78-70.93Q136.02-69.62 136.02-67.52ZM123.82-83.69L123.82-83.69Q117.83-83.69 114.20-86.80Q110.57-89.90 110.57-94.92L110.57-94.92Q110.57-99.93 114.20-102.97Q117.83-106.00 123.82-106.00L123.82-106.00Q129.88-106.00 133.51-102.97Q137.14-99.93 137.14-94.92L137.14-94.92Q137.14-89.90 133.51-86.80Q129.88-83.69 123.82-83.69ZM180.33-106.52L180.33-106.52L180.33-62.51Q183.25-65.35 186.40-67.45L186.40-67.45Q194.11-72.61 203.46-72.61L203.46-72.61Q212.30-72.61 219.26-68.12Q226.22-63.63 230.23-55.66Q234.23-47.68 234.23-37.28L234.23-37.28Q234.23-25.38 229.48-16.58Q224.72-7.79 216.56-2.96Q208.40 1.87 198.30 1.87L198.30 1.87Q189.39 1.87 182.50-2.32L182.50-2.32Q179.96-3.82 177.79-5.91L177.79-5.91L171.65-0.75Q167.91 0.75 166.26 1.24Q164.61 1.72 163.12 1.72L163.12 1.72Q161.39 1.72 160.31 0.75Q159.22-0.22 159.22-2.25L159.22-2.25L159.22-93.95Q159.22-95.82 158.66-96.64Q158.10-97.46 156.83-97.69L156.83-97.69L152.86-97.99Q151.51-98.36 150.91-99.04Q150.32-99.71 150.32-100.76L150.32-100.76Q150.32-101.96 151.06-102.70Q151.81-103.45 153.76-104.20L153.76-104.20L167.68-109.29Q170.68-110.41 172.36-110.86Q174.05-111.31 175.39-111.31L175.39-111.31Q177.86-111.31 179.10-110.00Q180.33-108.69 180.33-106.52ZM180.33-54.80L180.33-13.25Q182.35-11.08 184.60-9.66L184.60-9.66Q189.17-6.66 194.48-6.66L194.48-6.66Q199.65-6.66 203.65-9.66Q207.66-12.65 209.98-18.98Q212.30-25.30 212.30-35.03L212.30-35.03Q212.30-44.17 210.05-50.15Q207.81-56.14 203.88-59.10Q199.95-62.06 194.93-62.06L194.93-62.06Q189.54-62.06 184.82-58.84L184.82-58.84Q182.43-57.19 180.33-54.80L180.33-54.80ZM277.57-4.94L277.57-4.94Q282.74-4.94 285.54-7.52Q288.35-10.11 288.35-14.00L288.35-14.00Q288.35-16.47 287.27-18.49Q286.18-20.51 283.07-22.16Q279.97-23.80 274.05-25.23L274.05-25.23Q262.53-27.55 256.20-31.14Q249.88-34.73 247.44-39.49Q245.01-44.24 245.01-49.93L245.01-49.93Q245.01-60.33 252.38-66.47Q259.76-72.61 273.68-72.61L273.68-72.61Q278.70-72.61 281.88-71.79Q285.06-70.96 287.08-70.10Q289.10-69.24 290.67-69.24L290.67-69.24Q292.32-69.24 293.18-70.10Q294.04-70.96 294.90-71.79Q295.76-72.61 297.33-72.61L297.33-72.61Q298.46-72.61 299.36-71.90Q300.25-71.19 300.85-69.17L300.85-69.17L305.79-54.12Q306.69-51.50 306.36-49.85Q306.02-48.21 304.30-47.53L304.30-47.53Q302.57-46.86 301.34-47.50Q300.10-48.13 298.91-49.85L298.91-49.85Q295.61-55.77 291.76-59.25Q287.90-62.73 283.67-64.26Q279.44-65.80 274.88-65.80L274.88-65.80Q268.51-65.80 265.30-63.22Q262.08-60.63 262.08-56.22L262.08-56.22Q262.08-53.60 263.42-51.50Q264.77-49.41 268.48-47.65Q272.18-45.89 279.07-44.24L279.07-44.24Q288.88-42.14 294.57-38.81Q300.25-35.48 302.76-30.80Q305.27-26.13 305.27-19.84L305.27-19.84Q305.27-13.40 301.94-8.50Q298.61-3.59 292.66-0.86Q286.71 1.87 278.92 1.87L278.92 1.87Q273.98 1.87 271.02 0.90Q268.07-0.07 266.16-1.01Q264.25-1.95 262.45-1.95L262.45-1.95Q260.80-1.95 259.72-1.01Q258.63-0.07 257.66 0.90Q256.69 1.87 255.27 1.87L255.27 1.87Q254.14 1.87 253.36 1.05Q252.57 0.22 252.20-1.72L252.20-1.72L249.28-16.02Q248.75-19.01 249.09-20.47Q249.43-21.93 251.00-22.53L251.00-22.53Q252.65-23.21 253.92-22.42Q255.19-21.63 256.46-19.54L256.46-19.54Q261.10-11.68 266.53-8.31Q271.96-4.94 277.57-4.94Z";

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const easeIO = (x: number) => {
  x = clamp(x);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
const easeIn = (x: number) => Math.pow(clamp(x), 3);
const backOut = (x: number) => {
  x = clamp(x);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const f = (n: number) => n.toFixed(2);

// Dome outline: flat base on y = 0, straight sides up to -s, elliptical top to -h.
function shape(w: number, h: number, s: number): string {
  const mid = s + K * (h - s);
  return (
    `M ${f(-w)} 0 L ${f(-w)} ${f(-s)} ` +
    `C ${f(-w)} ${f(-mid)} ${f(-K * w)} ${f(-h)} 0 ${f(-h)} ` +
    `C ${f(K * w)} ${f(-h)} ${f(w)} ${f(-mid)} ${f(w)} ${f(-s)} L ${f(w)} 0 Z`
  );
}

interface Spark {
  x1: string;
  y1: string;
  x2: string;
  y2: string;
  opacity: number;
}

function sparks(cx: number, cy: number, angles: number[], prog: number, opacity: number): Spark[] {
  const r1 = 16 + 12 * prog;
  const r2 = r1 + 13;
  return angles.map((a) => {
    const ar = (a * Math.PI) / 180;
    return {
      x1: f(cx + Math.cos(ar) * r1),
      y1: f(cy + Math.sin(ar) * r1),
      x2: f(cx + Math.cos(ar) * r2),
      y2: f(cy + Math.sin(ar) * r2),
      opacity,
    };
  });
}

// Everything that changes over time, for one moment t (seconds).
function frame(t: number) {
  let ibsOp = 1;
  if (t >= 0.5 && t < 1.0) ibsOp = 1 - easeIO((t - 0.5) / 0.5);
  else if (t >= 1.0 && t < 2.2) ibsOp = 0;
  else if (t >= 2.2 && t < 2.35) ibsOp = (t - 2.2) / 0.15;
  const showStaticD = t < 0.5 || t >= 2.2;

  const tipping = t < 1.1;
  const tipK = easeIn((t - 0.5) / 0.6);
  const slideK = easeIO((t - 1.5) / 0.7);

  const from = tipping ? D : S;
  const to = tipping ? S : C;
  const k = tipping ? tipK : slideK;
  const w = lerp(from.w, to.w, k);
  const h = lerp(from.h, to.h, k);
  const s = lerp(from.s, to.s, k);

  const knobY = -(h + 19);
  const knobPop = t >= 1.15 && t < 4.4 ? Math.max(0, backOut((t - 1.15) / 0.35)) : 0;
  const knobR = (8 + 4 * clamp((w - S.w) / (C.w - S.w))) * knobPop;

  const bx = lerp(LAND_X, CENTER_X, slideK);
  const hop = t >= 1.1 && t < 1.35 ? 12 * Math.sin((Math.PI * (t - 1.1)) / 0.25) : 0;

  let jig = 0;
  let jigY = 0;
  if (t >= 2.4 && t < 2.9) {
    const env = Math.sin(Math.PI * ((t - 2.4) / 0.5));
    jig = 3.5 * env * Math.sin(2 * Math.PI * 7 * (t - 2.4));
    jigY = -3 * env * Math.abs(Math.sin(2 * Math.PI * 7 * (t - 2.4)));
  }
  const pop = backOut((t - 2.9) / 0.5);
  const floatK = easeIn((t - 3.8) / 0.6);
  const liftY = -140 * pop - 170 * floatK + jigY;
  const tilt = -8 * clamp(pop) + jig;
  const lidOp = t >= 4.4 ? 0 : t < 3.8 ? 1 : 1 - clamp((t - 3.8) / 0.5);

  const lidTransform = tipping
    ? `translate(${f(PIVOT.x)} ${f(PIVOT.y)}) rotate(${f(90 * (1 - tipK))}) translate(${f(-(w + HALF))} ${f(-HALF)})`
    : `translate(${f(bx)} ${f(BASE_Y - hop + knobY + liftY)}) rotate(${f(tilt)}) translate(0 ${f(-knobY)})`;

  let plateK = 0;
  if (t >= 0.7 && t < 4.4) plateK = easeOut((t - 0.7) / 0.35);
  else if (t >= 4.4 && t < 5.0) plateK = 1 - easeIO((t - 4.4) / 0.6);
  const plateCX = tipping ? LAND_X : bx;
  const plateHalf = ((tipping ? S.w : w) + 20) * plateK;

  const lsP = clamp((t - 1.1) / 0.4);
  const lsOp = t >= 1.1 && t <= 1.5 ? Math.sin(Math.PI * lsP) : 0;
  const rsP = clamp((t - 3.05) / 0.5);
  const rsOp = t >= 3.05 && t <= 3.55 ? Math.sin(Math.PI * rsP) : 0;

  return {
    ibsOp,
    showStaticD,
    lidTransform,
    lidOp,
    lidPath: shape(w, h, s),
    fillOp: tipping ? clamp((tipK - 0.2) / 0.5) : 1,
    shinePath: `M ${f(-0.64 * w)} ${f(-0.4 * h)} Q ${f(-0.55 * w)} ${f(-0.68 * h)} ${f(-0.25 * w)} ${f(-0.8 * h)}`,
    shineOp: tipping ? clamp((tipK - 0.7) / 0.3) : 1,
    knobY,
    knobR,
    plateX1: plateCX - plateHalf,
    plateX2: plateCX + plateHalf,
    plateVisible: plateHalf > 1,
    landSparks: [
      ...sparks(LAND_X - S.w - 16, 318, [180, -150, -120], lsP, lsOp),
      ...sparks(LAND_X + S.w + 16, 318, [0, -30, -60], lsP, lsOp),
    ],
    revealSparks: [
      ...sparks(-2, 212, [-170, -135, -100], rsP, rsOp),
      ...sparks(314, 212, [-80, -45, -10], rsP, rsOp),
    ],
  };
}

const REST_D = shape(D.w, D.h, D.s);

interface Props {
  /** Width in px; height follows the 640 × 470 drawing. */
  width?: number;
  /** Main color (cream on dark pages). */
  ink?: string;
  /** Color of the shine on the dome (the page background works well). */
  shine?: string;
  /** Text read by screen readers. */
  label?: string;
}

export function DibsAnimation({ width = 320, ink = "var(--cream)", shine = "var(--bg)", label = "Loading Dibs" }: Props) {
  const [t, setT] = useState(0);

  useEffect(() => {
    // People who turn off motion in their system settings see the still "Dibs".
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    let last: number | null = null;
    const tick = (now: number) => {
      const dt = last === null ? 0 : Math.min(0.05, (now - last) / 1000);
      last = now;
      setT((prev) => (prev + dt) % LOOP);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const fr = frame(t);
  const line = { fill: "none", stroke: ink, strokeWidth: 22.8, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  const spark = { fill: "none", stroke: ink, strokeWidth: 6, strokeLinecap: "round" } as const;

  return (
    <svg
      viewBox="0 -40 640 470"
      width={width}
      height={Math.round((width * 470) / 640)}
      role="img"
      aria-label={label}
      className="dibs-animation"
    >
      <g transform="translate(174.1 0)">
        <line {...line} x1={f(fr.plateX1)} y1="332.7" x2={f(fr.plateX2)} y2="332.7" opacity={fr.plateVisible ? 1 : 0} />
        <path {...line} d={REST_D} transform="translate(17.4 268.9) rotate(90)" opacity={fr.showStaticD ? 1 : 0} />
        <path d={IBS_PATH} transform="translate(0 319.5)" fill={ink} opacity={f(fr.ibsOp)} />
        {fr.revealSparks.map((sp, i) => (
          <line key={`r${i}`} {...spark} x1={sp.x1} y1={sp.y1} x2={sp.x2} y2={sp.y2} opacity={f(sp.opacity)} />
        ))}
        <g transform={fr.lidTransform} opacity={f(fr.lidOp)}>
          <path {...line} d={fr.lidPath} fill={ink} fillOpacity={f(fr.fillOp)} />
          <path d={fr.shinePath} fill="none" stroke={shine} strokeWidth={9} strokeLinecap="round" opacity={f(fr.shineOp)} />
          <circle cx="0" cy={f(fr.knobY)} r={f(fr.knobR)} fill={ink} />
        </g>
        {fr.landSparks.map((sp, i) => (
          <line key={`l${i}`} {...spark} x1={sp.x1} y1={sp.y1} x2={sp.x2} y2={sp.y2} opacity={f(sp.opacity)} />
        ))}
      </g>
    </svg>
  );
}
