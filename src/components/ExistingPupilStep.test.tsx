import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ExistingPupilStep from "./ExistingPupilStep";
import type { PupilMatch } from "../lib/api/people";

const MATCH: PupilMatch = {
  student_id: "s1",
  name: "Aarav Sharma",
  admission_number: "J1/2024/0007",
  birth_date: "2014-05-10",
  status: "left",
  left_on: "2026-11-02",
  last_class: "Class 6",
  reasons: ["name_birth_phone", "pen"],
};

describe("the existing pupil step on admission", () => {
  afterEach(cleanup);

  it("shows the pupil on record and why they match", () => {
    render(<ExistingPupilStep matches={[MATCH]} onLink={vi.fn()} onCreateAnyway={vi.fn()} onBack={vi.fn()} />);
    expect(screen.getByText("Aarav Sharma")).toBeTruthy();
    expect(screen.getByText(/J1\/2024\/0007/)).toBeTruthy();
    expect(screen.getByText(/Same PEN/)).toBeTruthy();
  });

  it("links to the pupil on record", () => {
    const onLink = vi.fn();
    render(<ExistingPupilStep matches={[MATCH]} onLink={onLink} onCreateAnyway={vi.fn()} onBack={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Link" }));
    expect(onLink).toHaveBeenCalledWith(MATCH);
  });

  it("makes a new record only with a reason of ten characters or more", () => {
    const onCreate = vi.fn();
    render(<ExistingPupilStep matches={[MATCH]} onLink={vi.fn()} onCreateAnyway={onCreate} onBack={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Create anyway" }));
    const create = screen.getByRole("button", { name: "Create new record" }) as HTMLButtonElement;
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Twins" } });
    expect(create.disabled).toBe(true);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Twins with the same name" } });
    expect(create.disabled).toBe(false);
    fireEvent.click(create);
    expect(onCreate).toHaveBeenCalledWith("Twins with the same name");
  });
});
