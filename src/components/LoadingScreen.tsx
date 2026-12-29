import { SkoolHausLoader, PixelHouse } from "./brand/SkoolHausLoader";
import { rememberedBrand } from "../lib/api/branding";

/**
 * The full-screen loader. It shows the school's own logo and name when this device has
 * signed in to a school before, otherwise the SkoolHaus pixel house building itself.
 */
export default function LoadingScreen({ label = "Loading" }: { label?: string }) {
  const school = rememberedBrand();
  if (school) {
    return <SkoolHausLoader fullScreen schoolName={school.name} schoolLogoUrl={school.logo} label={label} />;
  }
  return (
    <div className="shl shl--fullscreen" role="status" aria-live="polite" aria-label={label}>
      <PixelHouse size={112} />
      <img src="/brand/skoolhaus-wordmark-light.svg" alt="SkoolHaus" style={{ height: 22, width: "auto", imageRendering: "pixelated", marginTop: 8 }} />
      <div className="shl-label">
        <span>{label}</span>
        <span className="shl-cursor" aria-hidden="true" />
      </div>
    </div>
  );
}

/** A small loader for a card or table while its data arrives. */
export function DataLoader({ label = "Loading", className = "" }: { label?: string; className?: string }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 py-12 text-gray-500 ${className}`} role="status" aria-live="polite">
      <PixelHouse size={40} background={false} />
      <div className="shl-label">
        <span>{label}</span>
        <span className="shl-cursor" aria-hidden="true" />
      </div>
    </div>
  );
}
