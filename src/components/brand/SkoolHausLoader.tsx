/**
 * SkoolHaus loaders (8-bit style). No dependencies beyond React 18.
 *
 *   <SkoolHausLoader schoolName="..." schoolLogoUrl="..." />  school splash: the school's own
 *     logo in a chasing pixel frame, its name, "Loading" with a blinking cursor, and a small
 *     "Powered by SkoolHaus" line with the pixel house building itself.
 *   <PixelHouse size={48} />  the SkoolHaus pixel house on its own; animated builds row by row.
 *
 * Both respect prefers-reduced-motion: the frame, house and cursor then show still.
 * Import the CSS once: import "./SkoolHausLoader.css" (done below).
 */
import React, { useId, useState } from "react";
import "./SkoolHausLoader.css";

const HOUSE_ART: string[] = [
  "....*......s....",
  "............s...",
  ".*.....bB..PP...",
  "......bbBB.PP...",
  ".....bbbBBBPP...",
  "....bbbbBBBB....",
  "...bbbbbBBBBB...",
  "..bbbbbbBBBBBB..",
  ".NNNNNNNNNNNNNN.",
  "..wwwwwwwwwwww..",
  "..WWOOWWWWGGWw..",
  "..WWOOWDDWGGWw..",
  "..WWWWWDDWWWWw..",
  "..WWWWWDkWWWWw..",
  "..WWWWWDDWWWWw..",
  "gggggggggggggggg"
];

const HOUSE_COLOURS: Record<string, string> = {
  "b": "#5AA2FF",
  "B": "#1877F2",
  "N": "#1E40AF",
  "W": "#FFFFFF",
  "w": "#E2E8F0",
  "O": "#FFA726",
  "G": "#10B981",
  "D": "#1E40AF",
  "k": "#FFA726",
  "P": "#8B5CF6",
  "s": "#CBD5E1",
  "*": "#FEF3C7",
  "g": "#10B981"
};

const RING_COLOURS = ["#1877F2", "#FFA726", "#10B981", "#8B5CF6"];
const RING_GRID = 14;

type Cell = { x: number; y: number; fill: string };

const HOUSE_CELLS: Cell[] = HOUSE_ART.flatMap((row, y) =>
  row.split("").flatMap((ch, x) => (HOUSE_COLOURS[ch] ? [{ x, y, fill: HOUSE_COLOURS[ch] }] : [])),
);

const RING_CELLS: Cell[] = (() => {
  const pts: Array<[number, number]> = [];
  const n = RING_GRID - 1;
  for (let x = 0; x <= n; x++) pts.push([x, 0]);
  for (let y = 1; y <= n; y++) pts.push([n, y]);
  for (let x = n - 1; x >= 0; x--) pts.push([x, n]);
  for (let y = n - 1; y >= 1; y--) pts.push([0, y]);
  return pts.map(([x, y], i) => ({ x, y, fill: RING_COLOURS[Math.floor(i / 3) % RING_COLOURS.length] }));
})();

function cleanId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, "");
}

export interface PixelHouseProps {
  /** Width and height in px. */
  size?: number;
  /** Build the house row by row, on a loop. */
  animated?: boolean;
  /** Draw the dark rounded tile behind the house (the app icon look). */
  background?: boolean;
  /** Accessible name. Leave out when the house is decoration next to visible text. */
  title?: string;
  className?: string;
}

export function PixelHouse({ size = 64, animated = true, background = true, title, className }: PixelHouseProps) {
  const clip = "shclip" + cleanId(useId());
  const classes = ["sh-house", animated ? "sh-house--animated" : "", className ?? ""].filter(Boolean).join(" ");
  const cells = background ? HOUSE_CELLS : HOUSE_CELLS.filter((c) => !"*sg".includes(HOUSE_ART[c.y][c.x]));
  return (
    <svg
      className={classes}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <defs>
        <clipPath id={clip}>
          <rect width="16" height="16" rx="3.6" />
        </clipPath>
      </defs>
      <g clipPath={background ? `url(#${clip})` : undefined}>
        {background && <rect width="16" height="16" fill="#0F172A" />}
        {cells.map((c) => (
          <rect
            key={`${c.x}-${c.y}`}
            className="sh-px"
            x={c.x}
            y={c.y}
            width="1"
            height="1"
            fill={c.fill}
            style={animated ? { animationDelay: `${(15 - c.y) * 70}ms` } : undefined}
          />
        ))}
      </g>
    </svg>
  );
}

export interface SkoolHausLoaderProps {
  /** The school's own name, shown under its logo. */
  schoolName: string;
  /** The school's logo. When missing or it fails to load, the school's initials show instead. */
  schoolLogoUrl?: string | null;
  /** Text under the name. */
  label?: string;
  /** Cover the whole screen (page loads, sign-in, switching schools). */
  fullScreen?: boolean;
  /** Show the small "Powered by SkoolHaus" line. */
  showPoweredBy?: boolean;
  /** Size of the logo frame in px. */
  size?: number;
  theme?: "light" | "dark";
  className?: string;
}

function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "S").slice(0, 2);
  return letters.toUpperCase();
}

export function SkoolHausLoader({
  schoolName,
  schoolLogoUrl,
  label = "Loading",
  fullScreen = false,
  showPoweredBy = true,
  size = 112,
  theme = "light",
  className,
}: SkoolHausLoaderProps) {
  const [logoFailed, setLogoFailed] = useState(false);
  const showLogo = Boolean(schoolLogoUrl) && !logoFailed;
  const classes = [
    "shl",
    fullScreen ? "shl--fullscreen" : "",
    theme === "dark" ? "shl--dark" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");
  const cycle = 1.6;

  return (
    <div className={classes} role="status" aria-live="polite" aria-label={`${label}, ${schoolName}`}>
      <div className="shl-stage" style={{ width: size, height: size }} aria-hidden="true">
        <svg className="shl-ring" viewBox={`0 0 ${RING_GRID} ${RING_GRID}`} shapeRendering="crispEdges">
          {RING_CELLS.map((c, i) => (
            <rect
              key={i}
              x={c.x + 0.12}
              y={c.y + 0.12}
              width="0.76"
              height="0.76"
              fill={c.fill}
              style={{ animationDelay: `${((i / RING_CELLS.length) - 1) * cycle}s` }}
            />
          ))}
        </svg>
        {showLogo ? (
          <img className="shl-logo" src={schoolLogoUrl as string} alt="" onError={() => setLogoFailed(true)} />
        ) : (
          <div className="shl-logo shl-initials" style={{ fontSize: Math.round(size * 0.24) }}>
            {initialsOf(schoolName)}
          </div>
        )}
      </div>
      <div className="shl-name">{schoolName}</div>
      <div className="shl-label">
        <span>{label}</span>
        <span className="shl-cursor" aria-hidden="true" />
      </div>
      {showPoweredBy && (
        <div className="shl-powered">
          <PixelHouse size={18} />
          <span>
            Powered by <strong>SkoolHaus</strong>
          </span>
        </div>
      )}
    </div>
  );
}

export default SkoolHausLoader;
