/**
 * Each school's own name and logo, which the app shows first. SkoolHaus itself appears only
 * as a small "Powered by SkoolHaus" mark.
 */
import { api, getSchoolId } from "./client";

export interface SchoolBrand {
  id: string;
  code: string;
  name: Record<string, string>;
  short_name: Record<string, string>;
  /** Changes whenever the logo is replaced; null when the school has none. */
  logo_version: string | null;
  primary: string | null;
  accent: string | null;
}

/** What the sign-in page and the first loader show before anyone is signed in. */
export interface RememberedBrand {
  name: string;
  logo: string | null;
}

const ME = { school: false } as const;
const REMEMBER_KEY = "skoolhaus.brand";
const urls = new Map<string, string>();

export function brandName(s: Pick<SchoolBrand, "name" | "code"> | null | undefined, lang = "en"): string {
  if (!s) return "";
  return s.name?.[lang] || s.name?.en || Object.values(s.name || {})[0] || s.code;
}

export function initials(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w && !/^(the|of|and)$/i.test(w));
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] || "S").slice(0, 2);
  return letters.toUpperCase();
}

export async function mySchools(): Promise<SchoolBrand[]> {
  return (await api.get<{ items: SchoolBrand[] }>("/me/schools", undefined, { school: false })).items || [];
}

/** A local address for the school's logo, fetched once per logo version. */
export async function logoUrl(s: Pick<SchoolBrand, "id" | "logo_version">): Promise<string | null> {
  if (!s.logo_version) return null;
  const key = `${s.id}:${s.logo_version}`;
  const cached = urls.get(key);
  if (cached) return cached;
  try {
    const res = await api.get<Response>(`/me/schools/${s.id}/logo`, undefined, { ...ME, raw: true });
    const url = URL.createObjectURL(await res.blob());
    urls.set(key, url);
    return url;
  } catch {
    return null;
  }
}

/** The brand to show now: the school picked in the header, else the person's first school. */
export function currentBrand(list: SchoolBrand[]): SchoolBrand | null {
  const id = getSchoolId();
  return list.find((s) => s.id === id) || list[0] || null;
}

export function uploadSchoolLogo(schoolId: string, file: Blob): Promise<unknown> {
  return api.put(`/platform/schools/${schoolId}/logo`, file, {
    headers: { "Content-Type": file.type || "application/octet-stream" },
    school: schoolId,
  });
}

export function removeSchoolLogo(schoolId: string): Promise<unknown> {
  return api.del(`/platform/schools/${schoolId}/logo`, { school: schoolId });
}

/** Keep the school's name and a small copy of its logo for the sign-in page on this device. */
export async function rememberBrand(name: string, logo: string | null): Promise<void> {
  let data: string | null = null;
  if (logo) {
    try {
      const blob = await (await fetch(logo)).blob();
      if (blob.size <= 150_000) {
        data = await new Promise<string>((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result));
          r.onerror = () => reject(r.error);
          r.readAsDataURL(blob);
        });
      }
    } catch {
      data = null;
    }
  }
  try {
    localStorage.setItem(REMEMBER_KEY, JSON.stringify({ name, logo: data }));
  } catch {
    /* storage may be full or off */
  }
}

export function rememberedBrand(): RememberedBrand | null {
  try {
    const v = JSON.parse(localStorage.getItem(REMEMBER_KEY) || "null");
    if (v && typeof v.name === "string" && v.name) {
      const logo = typeof v.logo === "string" && v.logo.startsWith("data:image/") ? v.logo : null;
      return { name: v.name, logo };
    }
  } catch {
    /* ignore a damaged value */
  }
  return null;
}

export function forgetBrand(): void {
  try {
    localStorage.removeItem(REMEMBER_KEY);
  } catch {
    /* ignore */
  }
}
