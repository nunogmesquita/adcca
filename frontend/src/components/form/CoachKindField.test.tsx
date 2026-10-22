import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CoachKindField } from "./CoachKindField";

afterEach(cleanup);

describe("CoachKindField", () => {
	it("offers coach and staff, with the current kind chosen", async () => {
		const onChange = vi.fn();
		render(<CoachKindField value="COACH" onChange={onChange} />);

		expect(screen.getByLabelText("Treinador")).toBeChecked();
		await userEvent.click(screen.getByLabelText("Staff (sem acesso à plataforma)"));
		expect(onChange).toHaveBeenCalledWith("STAFF");
	});

	it("shows the kind as text when not editing", () => {
		render(<CoachKindField value="STAFF" onChange={() => {}} editing={false} />);

		expect(screen.getByText("Staff (sem acesso à plataforma)")).toBeInTheDocument();
		expect(screen.queryByRole("radio")).toBeNull();
	});
});
