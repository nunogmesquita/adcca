import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExerciseFilters } from "./ExerciseFilters";

// Data the screen loads on the side, not what these tests are about: it fails as it would offline.
vi.mock("@/api/coachReferencial", async (original) => ({
	...(await original<typeof import("@/api/coachReferencial")>()),
	fetchReferencial: vi.fn().mockRejectedValue(new Error("not under test")),
}));

afterEach(cleanup);

const authors = [{ id: "c1", name: "Rita" }];

describe("ExerciseFilters", () => {
	it("filters by part, players, author and text", async () => {
		const onChange = vi.fn();
		render(<ExerciseFilters filters={{}} authors={authors} onChange={onChange} />);
		await userEvent.selectOptions(screen.getAllByRole("combobox")[0], "MAIN");
		expect(onChange).toHaveBeenLastCalledWith({ part: "MAIN" });
		await userEvent.selectOptions(screen.getAllByRole("combobox")[1], "c1");
		expect(onChange).toHaveBeenLastCalledWith({ authorId: "c1" });
		await userEvent.type(screen.getByLabelText("Nº de jogadores"), "6");
		expect(onChange).toHaveBeenLastCalledWith({ players: 6 });
		await userEvent.type(screen.getByLabelText("Pesquisar"), "r");
		expect(onChange).toHaveBeenLastCalledWith({ q: "r" });
	});

	it("offers to clear only when a filter is on", async () => {
		const onChange = vi.fn();
		const { rerender } = render(
			<ExerciseFilters filters={{}} authors={authors} onChange={onChange} />,
		);
		expect(screen.queryByRole("button", { name: "Limpar filtros" })).not.toBeInTheDocument();
		rerender(<ExerciseFilters filters={{ part: "MAIN" }} authors={authors} onChange={onChange} />);
		await userEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
		expect(onChange).toHaveBeenCalledWith({});
	});
});
