import { describe, expect, it } from "vitest";
import { carriedOverLines, type FeesCarriedOver } from "./people";

const fees = (over: Partial<FeesCarriedOver>): FeesCarriedOver => ({
  concessions: [],
  invoices: [],
  paid_before_leaving: [],
  not_billed_while_away: 0,
  credit_used: 0,
  billed_up_to: "2027-03-31",
  ...over,
});

describe("what a re-admission carried over", () => {
  it("says nothing when fees are off", () => {
    expect(carriedOverLines({})).toEqual([]);
    expect(carriedOverLines(undefined)).toEqual([]);
  });

  it("lists concessions, new invoices, the time away and money used", () => {
    const lines = carriedOverLines({
      fees: fees({
        concessions: [
          { code: "SIB", name: "Sibling", status: "approved", how: "kept" },
          { code: "MER", name: "Merit", status: "pending", how: "requested" },
        ],
        invoices: [
          { id: "1", number: "J1/INV/1", label: "Quarter 3", due_on: "2027-01-10", amount: 150000, due: 100000, status: "part_paid" },
          { id: "2", number: "J1/INV/2", label: "Quarter 4", due_on: "2027-03-10", amount: 150000, due: 150000, status: "open" },
        ],
        paid_before_leaving: ["J1/INV/0"],
        not_billed_while_away: 1,
        credit_used: 50000,
      }),
    });
    expect(lines).toEqual([
      "Concessions kept: Sibling",
      "Concessions waiting for approval: Merit",
      "2 invoices raised (Quarter 3, Quarter 4), ₹3,000",
      "1 instalment from the time away not billed",
      "1 invoice paid before leaving kept as paid",
      "₹500 on account used",
    ]);
  });

  it("says when nothing is billed yet", () => {
    expect(carriedOverLines({ fees: fees({}) })).toEqual(["No new invoices yet"]);
  });
});
