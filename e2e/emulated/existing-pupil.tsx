// The "this looks like an existing pupil" step, rendered on its own for check-existing-pupil.mjs.
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import ExistingPupilStep from "../../src/components/ExistingPupilStep";
import { possibleDuplicates, type PupilMatch } from "../../src/lib/api/people";
import { ApiError } from "../../src/lib/api/client";

export const MATCHES: PupilMatch[] = [
  { student_id: "s1", name: "Aarav Sharma", admission_number: "J1/2024/0007", birth_date: "2014-05-10", status: "left", left_on: "2026-11-02", last_class: "Class 6", reasons: ["name_birth_phone", "pen"] },
];

export function mount(calls: string[]): void {
  const root = createRoot(document.getElementById("root")!);
  flushSync(() =>
    root.render(
      <ExistingPupilStep
        matches={MATCHES}
        onLink={(m) => calls.push(`link:${m.student_id}`)}
        onCreateAnyway={(r) => calls.push(`create:${r}`)}
        onBack={() => calls.push("back")}
      />,
    ),
  );
}

/** The matches the client reads from a refused admission. */
export function readMatches(): number | null {
  const err = new ApiError(409, { code: "people.possible_duplicate", message: "x", details: { matches: MATCHES } } as never);
  const other = possibleDuplicates(new ApiError(409, { code: "people.section_full", message: "x" } as never));
  return other === null ? (possibleDuplicates(err) || []).length : -1;
}
