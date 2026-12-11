import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UtGoalsField } from "./UtGoalsField";

vi.mock("../referencial/useReferencial", () => ({
	useReferencial: () => ({ principles: [{ code: "P1", name: "Contenção" }] }),
}));

afterEach(cleanup);

const goal = { text: "Fechar a linha", principle: null };

describe("UtGoalsField", () => {
	it("links an objective to a princípio", async () => {
		const onChange = vi.fn();
		render(<UtGoalsField goals={[goal]} onChange={onChange} />);
		await userEvent.selectOptions(screen.getByRole("combobox"), "P1");
		expect(onChange).toHaveBeenCalledWith([{ ...goal, principle: "P1" }]);
	});

	it("stops at three objectives", () => {
		render(<UtGoalsField goals={[goal, goal, goal]} onChange={vi.fn()} />);
		expect(screen.queryByRole("button", { name: "Acrescentar objetivo" })).toBeNull();
	});

	it("removes any objective, leaving an empty row when the last one goes", async () => {
		const onChange = vi.fn();
		const second = { text: "Pressionar alto", principle: "P1" };
		render(<UtGoalsField goals={[goal, second]} onChange={onChange} />);
		await userEvent.click(screen.getByRole("button", { name: "Remover objetivo 1" }));
		expect(onChange).toHaveBeenLastCalledWith([second]);

		cleanup();
		render(<UtGoalsField goals={[goal]} onChange={onChange} />);
		await userEvent.click(screen.getByRole("button", { name: "Remover objetivo 1" }));
		expect(onChange).toHaveBeenLastCalledWith([]);
	});
});
