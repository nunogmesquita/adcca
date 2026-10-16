import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TextAreaField } from "./TextAreaField";

afterEach(cleanup);

describe("TextAreaField", () => {
	it("is labelled and reports what is typed", async () => {
		const onChange = vi.fn();
		render(<TextAreaField label="Descrição" value="" onChange={onChange} />);
		await userEvent.type(screen.getByLabelText("Descrição"), "a");
		expect(onChange).toHaveBeenCalledWith("a");
	});

	it("shows the current value and respects disabled", () => {
		render(<TextAreaField label="Notas" value="Bom ritmo" onChange={() => {}} disabled />);
		const box = screen.getByLabelText("Notas");
		expect(box).toHaveValue("Bom ritmo");
		expect(box).toBeDisabled();
	});

	it("spans both columns when wide", () => {
		const { container } = render(<TextAreaField wide label="X" value="" onChange={() => {}} />);
		expect(container.firstChild).toHaveClass("sm:col-span-2");
	});
});
