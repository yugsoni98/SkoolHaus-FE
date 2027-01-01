import { beforeEach, describe, expect, it } from "vitest";
import { drop, enqueue, queued, resend, reviews, settle, type KeyStore } from "./offlineQueue";

class Memory implements KeyStore {
  data = new Map<string, string>();
  getItem(k: string) { return this.data.get(k) ?? null; }
  setItem(k: string, v: string) { this.data.set(k, v); }
  removeItem(k: string) { this.data.delete(k); }
}

const sheet = (period = 0, mark = "P") => ({
  section_id: "sec-6a",
  section_name: "6 A",
  date: "2027-01-04",
  period,
  version: 3,
  marks: [{ student_id: "aarav", mark }],
});

describe("registers kept while offline", () => {
  let store: Memory;
  beforeEach(() => { store = new Memory(); });

  it("keeps one list per teacher on a shared phone", () => {
    enqueue(store, "teacher-1", sheet(), 1);
    enqueue(store, "teacher-2", sheet(1), 2);
    expect(queued(store, "teacher-1").map((q) => q.period)).toEqual([0]);
    expect(queued(store, "teacher-2").map((q) => q.period)).toEqual([1]);
  });

  it("keeps only the newest register for the same class, day and period", () => {
    enqueue(store, "t", sheet(0, "P"), 1);
    enqueue(store, "t", sheet(0, "A"), 2);
    const list = queued(store, "t");
    expect(list).toHaveLength(1);
    expect(list[0].marks[0].mark).toBe("A");
  });

  it("gives an old shared list to the first person who signs in", () => {
    store.setItem("skoolhaus.attendance.queue", JSON.stringify([{ ...sheet(), client_id: "old" }]));
    expect(queued(store, "t").map((q) => q.client_id)).toEqual(["old"]);
    expect(store.getItem("skoolhaus.attendance.queue")).toBeNull();
  });

  it("moves a clash to review with the newer copy, and never throws it away", () => {
    const q = enqueue(store, "t", sheet(), 1);
    const out = settle(store, "t", [q], [{ client_id: q.client_id, status: "conflict", latest: { version: 5, students: [{ student_id: "aarav", mark: "A" }] } }]);
    expect(out.conflicts).toHaveLength(1);
    expect(queued(store, "t")).toEqual([]);
    const [r] = reviews(store, "t");
    expect(r.latest_version).toBe(5);
    expect(r.latest_marks).toEqual({ aarav: "A" });
  });

  it("sends the teacher's own marks over the newer copy, or keeps the newer copy", () => {
    const q = enqueue(store, "t", sheet(), 1);
    settle(store, "t", [q], [{ client_id: q.client_id, status: "conflict", latest: { version: 5, students: [] } }]);
    const again = resend(store, "t", q.client_id, 2);
    expect(again?.version).toBe(5);
    expect(reviews(store, "t")).toEqual([]);
    expect(queued(store, "t")).toHaveLength(1);

    const q2 = enqueue(store, "t", sheet(2), 3);
    settle(store, "t", [q2], [{ client_id: q2.client_id, status: "conflict", latest: { version: 9 } }]);
    drop(store, "t", q2.client_id);
    expect(reviews(store, "t")).toEqual([]);
  });

  it("keeps a register the server didn't answer", () => {
    const q = enqueue(store, "t", sheet(), 1);
    const out = settle(store, "t", [q], []);
    expect(out.saved).toBe(0);
    expect(queued(store, "t")).toHaveLength(1);
  });
});
