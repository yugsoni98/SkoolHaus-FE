import { useEffect, useState } from "react";
import { brandName, currentBrand, initials, logoUrl, mySchools, rememberBrand, rememberedBrand, type SchoolBrand } from "../../lib/api/branding";

let cache: Promise<SchoolBrand[]> | null = null;

function load(force = false): Promise<SchoolBrand[]> {
  if (!cache || force) cache = mySchools().catch(() => []);
  return cache;
}

/** Tell every header, sidebar and loader to read the school's name and logo again. */
export function brandChanged(): void {
  window.dispatchEvent(new Event("skoolhaus:brand-changed"));
}

export interface Brand {
  school: SchoolBrand | null;
  name: string;
  logo: string | null;
  ready: boolean;
}

/**
 * The school the person is working in: its name and logo. Before anyone is signed in
 * (signedIn false), the school last used on this device.
 */
export function useSchoolBrand(signedIn = true): Brand {
  const remembered = rememberedBrand();
  const [brand, setBrand] = useState<Brand>({ school: null, name: remembered?.name || "", logo: remembered?.logo || null, ready: !signedIn });

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    const read = async (force: boolean) => {
      const list = await load(force);
      const s = currentBrand(list);
      if (!s) {
        if (live) setBrand((b) => ({ ...b, ready: true }));
        return;
      }
      const name = brandName(s);
      const logo = await logoUrl(s);
      if (!live) return;
      setBrand({ school: s, name, logo, ready: true });
      void rememberBrand(name, logo);
    };
    void read(false);
    const again = () => void read(true);
    const switched = () => void read(false);
    window.addEventListener("skoolhaus:brand-changed", again);
    window.addEventListener("skoolhaus:school-changed", switched);
    return () => {
      live = false;
      window.removeEventListener("skoolhaus:brand-changed", again);
      window.removeEventListener("skoolhaus:school-changed", switched);
    };
  }, [signedIn]);

  return brand;
}

/** The school's logo, or its initials on the app's orange-to-blue tile when it has none. */
export function SchoolBadge({ name, logo, size = 40, rounded = "full", className = "" }: { name: string; logo: string | null; size?: number; rounded?: "full" | "xl"; className?: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [logo]);
  const radius = rounded === "full" ? "rounded-full" : "rounded-xl";
  if (logo && !failed) {
    return (
      <img src={logo} alt={`${name} logo`} onError={() => setFailed(true)}
        className={`${radius} object-contain bg-white border border-gray-200 flex-shrink-0 ${className}`}
        style={{ width: size, height: size }} />
    );
  }
  return (
    <div aria-hidden="true" className={`${radius} bg-gradient-to-br from-skoolhaus-orange to-skoolhaus-blue flex items-center justify-center text-white font-semibold flex-shrink-0 ${className}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}>
      {initials(name || "School")}
    </div>
  );
}

/** The small "Powered by SkoolHaus" pixel mark. */
export function PoweredBy({ tone = "light", height = 12, className = "" }: { tone?: "light" | "dark"; height?: number; className?: string }) {
  return (
    <img src={`/brand/skoolhaus-powered-by-inline-${tone}.svg`} alt="Powered by SkoolHaus" className={className}
      style={{ height, width: "auto", imageRendering: "pixelated" }} />
  );
}
