import { afterEach, describe, expect, it, vi } from "vitest";
import { fromIndianDate, lakhs, parseCsv, paymentKey, rupees, rupeesInput, schoolToday, toPaise } from "./fees";

describe("money on screen", () => {
  it("shows whole rupees plainly and keeps paise when there are some", () => {
    expect(rupees(4_80_000_00)).toBe("₹4,80,000");
    expect(rupees(83333)).toBe("₹833.33");
    expect(rupees(50, 2)).toBe("₹0.50");
  });

  it("fills an amount box with the exact amount", () => {
    expect(rupeesInput(83333)).toBe("833.33");
    expect(rupeesInput(48000_00)).toBe("48000");
  });

  it("reads what people type as paise", () => {
    expect(toPaise("48,000")).toBe(48_000_00);
    expect(toPaise("₹ 833.33")).toBe(83333);
    expect(toPaise("0.1")).toBe(10);
    expect(Number.isNaN(toPaise("abc"))).toBe(true);
  });

  it("shortens big totals in Indian units", () => {
    expect(lakhs(12_40_000_00)).toBe("₹12.4L");
    expect(lakhs(2_50_00_000_00)).toBe("₹2.5Cr");
    expect(lakhs(4_500_00)).toBe("₹4.5K");
    expect(lakhs(999_00)).toBe("₹999");
  });
});

describe("the school's date", () => {
  afterEach(() => vi.useRealTimers());

  it("is India's date even while UTC is still on the day before", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-01-01T19:30:00Z")); // 01:00 on 2 January in India
    expect(schoolToday()).toBe("2027-01-02");
    vi.setSystemTime(new Date("2027-01-01T18:00:00Z")); // 23:30 on 1 January in India
    expect(schoolToday()).toBe("2027-01-01");
  });

  it("reads dd/mm/yyyy dates", () => {
    const d = fromIndianDate("29/12/2026");
    expect(d && [d.getFullYear(), d.getMonth() + 1, d.getDate()]).toEqual([2026, 12, 29]);
    expect(fromIndianDate("2026-12-29")).toBeNull();
  });
});

describe("CSV from the server", () => {
  it("keeps quoted commas, doubled quotes and both kinds of line end", () => {
    const rows = parseCsv('Name,Note\r\n"Sharma, Aarav","said ""hi"""\nVerma,\n\n');
    expect(rows).toEqual([
      ["Name", "Note"],
      ["Sharma, Aarav", 'said "hi"'],
      ["Verma", ""],
    ]);
  });
});

describe("a payment form's key", () => {
  it("is new for each form and fits what the server takes", () => {
    const a = paymentKey();
    const b = paymentKey();
    expect(a).not.toBe(b);
    for (const k of [a, b]) expect(k).toMatch(/^[A-Za-z0-9._:-]{8,100}$/);
  });
});
