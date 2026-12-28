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
	it("filters by players, author and text, with no part or moment", async () => {
		const onChange = vi.fn();
		render(<ExerciseFilters filters={{}} authors={authors} onChange={onChange} futsal={false} />);
		expect(screen.getAllByRole("combobox")).toHaveLength(1);
		await userEvent.selectOptions(screen.getByRole("combobox"), "c1");
		expect(onChange).toHaveBeenLastCalledWith({ authorId: "c1" });
		await userEvent.type(screen.getByLabelText("Nº de jogadores"), "6");
		expect(onChange).toHaveBeenLastCalledWith({ players: 6 });
		await userEvent.type(screen.getByLabelText("Pesquisar"), "r");
		expect(onChange).toHaveBeenLastCalledWith({ q: "r" });
	});

	it("filters the futsal library by goalkeepers' or field players' exercises", async () => {
		const onChange = vi.fn();
		const { rerender } = render(
			<ExerciseFilters filters={{ q: "rondo" }} authors={authors} onChange={onChange} />,
		);
		const forWho = screen.getByLabelText(/^Para/);
		await userEvent.selectOptions(forWho, "field");
		expect(onChange).toHaveBeenLastCalledWith({ q: "rondo", goalkeeper: false });
		await userEvent.selectOptions(forWho, "goalkeeper");
		expect(onChange).toHaveBeenLastCalledWith({ q: "rondo", goalkeeper: true });

		rerender(
			<ExerciseFilters filters={{ goalkeeper: true }} authors={authors} onChange={onChange} />,
		);
		await userEvent.selectOptions(screen.getByLabelText(/^Para/), "");
		expect(onChange).toHaveBeenLastCalledWith({ goalkeeper: undefined });
	});

	it("leaves only the coach's favourites", async () => {
		const onChange = vi.fn();
		const { rerender } = render(
			<ExerciseFilters filters={{ q: "rondo" }} authors={authors} onChange={onChange} />,
		);
		await userEvent.click(screen.getByRole("switch", { name: "Só favoritos" }));
		expect(onChange).toHaveBeenLastCalledWith({ q: "rondo", favourite: true });
		rerender(
			<ExerciseFilters filters={{ favourite: true }} authors={authors} onChange={onChange} />,
		);
		expect(screen.getByRole("button", { name: "Limpar filtros" })).toBeInTheDocument();
		await userEvent.click(screen.getByRole("switch", { name: "Só favoritos" }));
		expect(onChange).toHaveBeenLastCalledWith({ favourite: undefined });
	});

	it("offers to clear only when a filter is on", async () => {
		const onChange = vi.fn();
		const { rerender } = render(
			<ExerciseFilters filters={{}} authors={authors} onChange={onChange} />,
		);
		expect(screen.queryByRole("button", { name: "Limpar filtros" })).not.toBeInTheDocument();
		rerender(<ExerciseFilters filters={{ q: "rondo" }} authors={authors} onChange={onChange} />);
		await userEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
		expect(onChange).toHaveBeenCalledWith({});
	});
});
