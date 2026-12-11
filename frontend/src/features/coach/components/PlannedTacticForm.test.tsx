import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PlannedTacticForm } from "./PlannedTacticForm";

afterEach(cleanup);

describe("PlannedTacticForm", () => {
	it("saves the tactic the game starts with", async () => {
		const onSave = vi.fn().mockResolvedValue(undefined);
		render(<PlannedTacticForm value={null} tactics={["1-2-1", "2-2"]} onSave={onSave} />);

		await userEvent.selectOptions(screen.getByRole("combobox"), "2-2");
		await userEvent.click(screen.getByRole("button", { name: "Guardar tática" }));

		await waitFor(() => expect(onSave).toHaveBeenCalledWith("2-2"));
	});

	it("only shows the saved tactic when read-only", () => {
		render(<PlannedTacticForm value="2-2" tactics={["1-2-1", "2-2"]} readOnly onSave={vi.fn()} />);
		expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe("2-2");
		expect(screen.queryByRole("button", { name: "Guardar tática" })).toBeNull();
	});
});
