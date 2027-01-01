import { describe, expect, it } from "vitest";
import { qrMatrix, qrSvgPath } from "./qr";

/** The three corner squares every reader looks for: 7x7, dark ring, light ring, dark core. */
function finderAt(m: boolean[][], row: number, col: number): boolean {
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3));
      const want = ring !== 2;
      if (m[row + r][col + c] !== want) return false;
    }
  }
  return true;
}

describe("the authenticator QR code", () => {
  const uri = "otpauth://totp/SkoolHaus:owner%40school.example?secret=JBSWY3DPEHPK3PXP&issuer=SkoolHaus";

  it("is a square of a valid QR size with the three finder squares", () => {
    const m = qrMatrix(uri);
    const n = m.length;
    expect(m.every((row) => row.length === n)).toBe(true);
    expect((n - 21) % 4).toBe(0);
    expect(finderAt(m, 0, 0)).toBe(true);
    expect(finderAt(m, 0, n - 7)).toBe(true);
    expect(finderAt(m, n - 7, 0)).toBe(true);
  });

  it("has the timing lines between the finders", () => {
    const m = qrMatrix(uri);
    for (let i = 8; i < m.length - 8; i++) {
      expect(m[6][i]).toBe(i % 2 === 0);
      expect(m[i][6]).toBe(i % 2 === 0);
    }
  });

  it("is the same for the same text, and longer text needs a bigger code", () => {
    expect(qrMatrix(uri)).toEqual(qrMatrix(uri));
    expect(qrMatrix(uri + "&digits=6&period=30&algorithm=SHA1").length).toBeGreaterThanOrEqual(qrMatrix(uri).length);
  });

  it("draws as one SVG path with the quiet margin readers need", () => {
    const { path, size } = qrSvgPath(uri);
    expect(size).toBe(qrMatrix(uri).length + 8);
    expect(path.startsWith("M")).toBe(true);
  });
});
