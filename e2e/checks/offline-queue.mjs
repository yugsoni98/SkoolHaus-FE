/**
 * Checks the offline register queue in plain Node (no browser, no backend):
 * each person's registers are kept apart, and a register someone else changed meanwhile
 * waits for review instead of being thrown away.
 *
 *   node e2e/checks/offline-queue.mjs
 */
import assert from "node:assert/strict";
import * as q from "../../src/lib/api/offlineQueue.ts";

class Store {
  m = new Map();
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}

const sheet = (section, date, marks = [{ student_id: "s1", mark: "A" }]) => ({
  section_id: section, section_name: `Class ${section}`, date, period: 0, version: 1, marks,
});

// Two teachers on one phone: each sees and sends only their own registers
let st = new Store();
q.enqueue(st, "anita", sheet("6A", "2027-01-04"), 1);
q.enqueue(st, "ravi", sheet("7B", "2027-01-04"), 2);
assert.deepEqual(q.queued(st, "anita").map((x) => x.section_id), ["6A"]);
assert.deepEqual(q.queued(st, "ravi").map((x) => x.section_id), ["7B"]);

// A newer register for the same class and day replaces the older one
q.enqueue(st, "anita", sheet("6A", "2027-01-04", [{ student_id: "s1", mark: "P" }]), 3);
assert.equal(q.queued(st, "anita").length, 1);
assert.equal(q.queued(st, "anita")[0].marks[0].mark, "P");

// A conflict is kept for review with the newer copy; a saved one leaves
q.enqueue(st, "anita", sheet("6B", "2027-01-04"), 4);
const sent = q.queued(st, "anita");
const r = q.settle(st, "anita", sent, [
  { client_id: sent[0].client_id, status: "conflict", latest: { version: 3, students: [{ student_id: "s1", mark: "A" }] } },
  { client_id: sent[1].client_id, status: "saved" },
]);
assert.equal(r.saved, 1);
assert.equal(r.conflicts.length, 1);
assert.equal(q.queued(st, "anita").length, 0);
const [rev] = q.reviews(st, "anita");
assert.equal(rev.latest_version, 3);
assert.deepEqual(rev.latest_marks, { s1: "A" });
assert.equal(q.reviews(st, "ravi").length, 0, "another person's review list stays empty");

// Send mine: back in the queue on the newer version, review cleared
q.resend(st, "anita", rev.client_id, 5);
assert.equal(q.reviews(st, "anita").length, 0);
assert.equal(q.queued(st, "anita")[0].version, 3);
assert.equal(q.queued(st, "anita")[0].marks[0].mark, "P");

// Keep theirs: dropped
const again = q.queued(st, "anita");
q.settle(st, "anita", again, [{ client_id: again[0].client_id, status: "conflict", latest: { version: 4, students: [] } }]);
q.drop(st, "anita", q.reviews(st, "anita")[0].client_id);
assert.equal(q.reviews(st, "anita").length, 0);
assert.equal(q.queued(st, "anita").length, 0);

// A register the server didn't answer stays queued
q.enqueue(st, "anita", sheet("6C", "2027-01-05"), 6);
q.settle(st, "anita", q.queued(st, "anita"), []);
assert.equal(q.queued(st, "anita").length, 1);

// The old list kept for the whole browser goes to the first person signed in
st = new Store();
st.setItem("skoolhaus.attendance.queue", JSON.stringify([{ ...sheet("8A", "2027-01-03"), client_id: "old" }]));
assert.equal(q.queued(st, null).length, 0);
assert.deepEqual(q.queued(st, "anita").map((x) => x.client_id), ["old"]);
assert.equal(st.getItem("skoolhaus.attendance.queue"), null);
assert.equal(q.queued(st, "ravi").length, 0);

console.log("offline queue: all checks passed");
