import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AbsenceReasonPicker } from "./AbsenceReasonPicker";

afterEach(cleanup);

describe("AbsenceReasonPicker", () => {
	it("offers the six reasons and reports the one tapped", async () => {
		const onReason = vi.fn();
		render(
			<AbsenceReasonPicker
				group="g"
				value={null}
				note={null}
				onReason={onReason}
				onNote={vi.fn()}
			/>,
		);
		expect(screen.getAllByRole("radio").map((r) => r.closest("label")?.textContent)).toEqual([
			"Doença",
			"Escola",
			"Família",
			"Férias",
			"Não avisou",
			"Outro",
		]);
		expect(screen.queryByRole("textbox")).toBeNull();
		await userEvent.click(screen.getByRole("radio", { name: "Doença" }));
		expect(onReason).toHaveBeenCalledWith("ILLNESS");
	});

	it("asks to write it down for Outro", async () => {
		const onNote = vi.fn();
		render(
			<AbsenceReasonPicker
				group="g"
				value="OTHER"
				note={null}
				onReason={vi.fn()}
				onNote={onNote}
			/>,
		);
		await userEvent.type(screen.getByRole("textbox", { name: "Escreva o motivo" }), "x");
		expect(onNote).toHaveBeenCalledWith("x");
	});
});
