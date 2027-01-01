/**
 * Registers kept on this device while the internet is down, one list per person signed in,
 * so a shared phone never sends one teacher's register as another's. A register that
 * someone else changed meanwhile isn't thrown away: it waits for its teacher to look at it,
 * then send their own marks over the newer copy or keep the newer copy.
 *
 * No imports, so the checks in e2e/checks can run it in plain Node.
 */

export interface QueuedSheet {
  client_id: string;
  section_id: string;
  section_name: string;
  date: string;
  period: number;
  version: number;
  marks: { student_id: string; mark: string }[];
}

/** A register the server refused because it changed meanwhile, with the newer copy. */
export interface ReviewSheet extends QueuedSheet {
  latest_version: number;
  /** The newer copy's marks, pupil id to mark. */
  latest_marks: Record<string, string>;
}

export interface SyncResult {
  client_id: string;
  status: string;
  code?: string;
  latest?: { version?: number; students?: { student_id: string; mark: string | null }[] };
}

export interface KeyStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const QUEUE = "skoolhaus.attendance.queue";
const REVIEW = "skoolhaus.attendance.review";

const keyOf = (base: string, account: string | null) => (account ? `${base}.${account}` : `${base}.signed-out`);

function read<T>(store: KeyStore, key: string): T[] {
  try {
    const all = JSON.parse(store.getItem(key) || "[]") as T[];
    return Array.isArray(all) ? all : [];
  } catch {
    return [];
  }
}

function keep<T>(store: KeyStore, key: string, list: T[]): void {
  if (list.length) store.setItem(key, JSON.stringify(list));
  else store.removeItem(key);
}

/** This person's registers waiting to be sent. A list kept before lists were per person
 * goes to the first person who signs in on the device; the server still checks that each
 * register is one they may mark. */
export function queued(store: KeyStore, account: string | null): QueuedSheet[] {
  const key = keyOf(QUEUE, account);
  const old = account ? read<QueuedSheet>(store, QUEUE) : [];
  if (old.length) {
    keep(store, key, [...read<QueuedSheet>(store, key), ...old]);
    store.removeItem(QUEUE);
  }
  return read<QueuedSheet>(store, key);
}

/** Keeps a register to send later; a newer one for the same class, day and period
 * replaces the older, and settles any review waiting for it. */
export function enqueue(store: KeyStore, account: string | null, s: Omit<QueuedSheet, "client_id">, now = Date.now()): QueuedSheet {
  const same = (q: QueuedSheet) => q.section_id === s.section_id && q.date === s.date && q.period === s.period;
  const list = queued(store, account).filter((q) => !same(q));
  const row = { ...s, client_id: `${s.section_id}:${s.date}:${s.period}:${now}` };
  list.push(row);
  keep(store, keyOf(QUEUE, account), list);
  keep(store, keyOf(REVIEW, account), reviews(store, account).filter((q) => !same(q)));
  return row;
}

/** This person's registers waiting for them to look at again. */
export function reviews(store: KeyStore, account: string | null): ReviewSheet[] {
  return read<ReviewSheet>(store, keyOf(REVIEW, account));
}

/** After a send: saved and refused registers leave the queue, conflicts move to review
 * with the newer copy, and anything the server didn't answer stays queued. */
export function settle(store: KeyStore, account: string | null, sent: QueuedSheet[], results: SyncResult[]): { saved: number; conflicts: ReviewSheet[]; failed: QueuedSheet[] } {
  const by = new Map(results.map((r) => [r.client_id, r]));
  const conflicts: ReviewSheet[] = [];
  const failed: QueuedSheet[] = [];
  let saved = 0;
  for (const q of sent) {
    const r = by.get(q.client_id);
    if (!r) continue;
    if (r.status === "saved") saved += 1;
    else if (r.status === "conflict") {
      const latest = r.latest || {};
      conflicts.push({
        ...q,
        latest_version: Number(latest.version ?? q.version),
        latest_marks: Object.fromEntries((latest.students || []).filter((x) => x.mark).map((x) => [x.student_id, String(x.mark)])),
      });
    } else failed.push(q);
  }
  const done = new Set(sent.filter((q) => by.has(q.client_id)).map((q) => q.client_id));
  keep(store, keyOf(QUEUE, account), queued(store, account).filter((q) => !done.has(q.client_id)));
  const waiting = reviews(store, account).filter((r) => !conflicts.some((c) => c.section_id === r.section_id && c.date === r.date && c.period === r.period));
  keep(store, keyOf(REVIEW, account), [...waiting, ...conflicts]);
  return { saved, conflicts, failed };
}

/** The teacher keeps their own marks: the register goes back in the queue on the newer
 * copy's version, so the next send replaces that copy. */
export function resend(store: KeyStore, account: string | null, clientId: string, now = Date.now()): QueuedSheet | null {
  const r = reviews(store, account).find((x) => x.client_id === clientId);
  if (!r) return null;
  const { latest_version, latest_marks: _m, client_id: _c, ...rest } = r;
  return enqueue(store, account, { ...rest, version: latest_version }, now);
}

/** The teacher keeps the newer copy: their offline marks are dropped. */
export function drop(store: KeyStore, account: string | null, clientId: string): void {
  keep(store, keyOf(REVIEW, account), reviews(store, account).filter((x) => x.client_id !== clientId));
}
