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
	const onAdd = vi.fn();
	const onClose = vi.fn();
	render(<GuestDialog search={search} onAdd={onAdd} onClose={onClose} />);
	return { search, onAdd, onClose };
}

describe("GuestDialog", () => {
	it("lists club athletes with their birth year and adds the chosen one as a guest", async () => {
		const { onAdd, onClose } = show();
		expect(await screen.findByText("Visitante Silva")).toBeInTheDocument();
		expect(screen.getByText("2012")).toBeInTheDocument();
		const add = screen.getByRole("button", { name: "Adicionar" });
		expect(add).toBeDisabled();
		await userEvent.click(screen.getByRole("checkbox", { name: /Visitante Silva/ }));
		await userEvent.click(add);
		expect(onAdd).toHaveBeenCalledWith([people[0]], []);
		expect(onClose).toHaveBeenCalled();
	});

	it("keeps who was ticked through another search, and adds them all at once", async () => {
		const search = vi.fn(async (query: string) =>
			people.filter((p) => p.name.toLowerCase().includes(query)),
		);
		const { onAdd } = show(search as unknown as Parameters<typeof show>[0]);
		await userEvent.click(await screen.findByRole("checkbox", { name: /Visitante Silva/ }));
		await userEvent.type(screen.getByRole("searchbox", { name: "Pesquisar" }), "outro");
		await waitFor(() => expect(search).toHaveBeenLastCalledWith("outro"));
		expect(screen.getByRole("checkbox", { name: /Visitante Silva/ })).toBeChecked();
		await userEvent.click(screen.getByRole("checkbox", { name: /Outro Costa/ }));
		await userEvent.click(screen.getByRole("button", { name: "Adicionar 2" }));
		expect(onAdd).toHaveBeenCalledWith(people, []);
	});

	it("searches by what is typed", async () => {
		const { search } = show();
		await screen.findByText("Visitante Silva");
		await userEvent.type(screen.getByRole("searchbox", { name: "Pesquisar" }), "out");
		await waitFor(() => expect(search).toHaveBeenLastCalledWith("out"));
	});

	it("adds children on trial by name only, as many as typed", async () => {
		const { onAdd } = show();
		await userEvent.click(screen.getByRole("radio", { name: "Em experiência" }));
		const add = screen.getByRole("button", { name: "Adicionar" });
		expect(add).toBeDisabled();
		await userEvent.type(screen.getByLabelText(/Nome de quem experimenta/), "Miguel");
		await userEvent.type(screen.getByLabelText("Outro nome"), " Rita ");
		await userEvent.click(screen.getByRole("button", { name: "Adicionar 2" }));
		expect(onAdd).toHaveBeenCalledWith([], ["Miguel", "Rita"]);
	});

	it("says when no club athlete matches, and when the search fails", async () => {
		show(vi.fn().mockResolvedValue([]));
		expect(await screen.findByText("Nenhum atleta do clube encontrado.")).toBeInTheDocument();
		cleanup();
		show(vi.fn().mockRejectedValue(new Error("Sem ligação")));
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
	});
});
