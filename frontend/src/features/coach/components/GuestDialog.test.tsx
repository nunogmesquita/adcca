import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GuestDialog } from "./GuestDialog";

afterEach(cleanup);

const people = [
	{ athleteId: "g1", name: "Visitante Silva", birthYear: 2012 },
	{ athleteId: "g2", name: "Outro Costa", birthYear: 2013 },
];

function show(search = vi.fn().mockResolvedValue(people)) {
	const onAddGuest = vi.fn();
	const onAddTrial = vi.fn();
	const onClose = vi.fn();
	render(
		<GuestDialog
			search={search}
			onAddGuest={onAddGuest}
			onAddTrial={onAddTrial}
			onClose={onClose}
		/>,
	);
	return { search, onAddGuest, onAddTrial, onClose };
}

describe("GuestDialog", () => {
	it("lists club athletes with their birth year and adds the chosen one as a guest", async () => {
		const { onAddGuest, onClose } = show();
		expect(await screen.findByText("Visitante Silva")).toBeInTheDocument();
		expect(screen.getByText("2012")).toBeInTheDocument();
		const add = screen.getByRole("button", { name: "Adicionar" });
		expect(add).toBeDisabled();
		await userEvent.click(screen.getByRole("button", { name: /Visitante Silva/ }));
		await userEvent.click(add);
		expect(onAddGuest).toHaveBeenCalledWith(people[0]);
		expect(onClose).toHaveBeenCalled();
	});

	it("searches by what is typed", async () => {
		const { search } = show();
		await screen.findByText("Visitante Silva");
		await userEvent.type(screen.getByRole("textbox", { name: "Pesquisar por nome" }), "out");
		await waitFor(() => expect(search).toHaveBeenLastCalledWith("out"));
	});

	it("adds a child on trial by name only", async () => {
		const { onAddTrial } = show();
		await userEvent.click(screen.getByRole("radio", { name: "Em experiência" }));
		const add = screen.getByRole("button", { name: "Adicionar" });
		expect(add).toBeDisabled();
		await userEvent.type(screen.getByLabelText(/Nome de quem experimenta/), "Miguel");
		await userEvent.click(add);
		expect(onAddTrial).toHaveBeenCalledWith("Miguel");
	});

	it("says when no club athlete matches, and when the search fails", async () => {
		show(vi.fn().mockResolvedValue([]));
		expect(await screen.findByText("Nenhum atleta do clube encontrado.")).toBeInTheDocument();
		cleanup();
		show(vi.fn().mockRejectedValue(new Error("Sem ligação")));
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
	});
});
