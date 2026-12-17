import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TemplateSummary } from "@/api/coachPlans";
import { TemplatePicker } from "./TemplatePicker";

afterEach(cleanup);

const mine: TemplateSummary = {
	id: "t1",
	name: "Treino de pressão",
	exerciseCount: 4,
	totalMinutes: 75,
	authorName: "Rita",
	authorId: "c1",
};
const theirs: TemplateSummary = {
	...mine,
	id: "t2",
	name: "Finalização",
	authorId: "c2",
	authorName: "Rui",
};

function show(templates: TemplateSummary[] = [mine, theirs]) {
	const h = {
		load: vi.fn().mockResolvedValue(templates),
		canDelete: (template: TemplateSummary) => template.authorId === "c1",
		onUse: vi.fn().mockResolvedValue(undefined),
		onDelete: vi.fn().mockResolvedValue(undefined),
		onClose: vi.fn(),
	};
	render(<TemplatePicker {...h} />);
	return h;
}

describe("TemplatePicker", () => {
	it("lists the templates with their size and author, and warns that using one replaces the plan", async () => {
		show();
		expect(await screen.findByText("Treino de pressão")).toBeInTheDocument();
		expect(screen.getByText(/4 exercícios · 75 min · Rita/)).toBeInTheDocument();
		expect(screen.getByText(/Substitui os objetivos/)).toBeInTheDocument();
	});

	it("uses a template", async () => {
		const h = show();
		await userEvent.click(await screen.findByRole("button", { name: "Usar: Finalização" }));
		await waitFor(() => expect(h.onUse).toHaveBeenCalledWith(theirs));
	});

	it("lets only the author delete a template", async () => {
		const h = show();
		await screen.findByText("Treino de pressão");
		expect(screen.queryByRole("button", { name: "Eliminar: Finalização" })).not.toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Eliminar: Treino de pressão" }));
		expect(screen.getByText("Eliminar o modelo?")).toBeInTheDocument();
		expect(h.onDelete).not.toHaveBeenCalled();
		await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));
		await waitFor(() => expect(h.onDelete).toHaveBeenCalledWith(mine));
		await waitFor(() => expect(screen.queryByText("Treino de pressão")).not.toBeInTheDocument());
	});

	it("keeps the template when the deletion is cancelled", async () => {
		const h = show();
		await userEvent.click(
			await screen.findByRole("button", { name: "Eliminar: Treino de pressão" }),
		);
		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(h.onDelete).not.toHaveBeenCalled();
		expect(screen.getByText("Treino de pressão")).toBeInTheDocument();
	});

	it("says what to do when there are no templates", async () => {
		show([]);
		expect(
			await screen.findByText("Ainda não há modelos. Guarde um plano como modelo."),
		).toBeInTheDocument();
	});

	it("shows why a template could not be opened", async () => {
		const h = show([mine]);
		h.onUse.mockRejectedValue(new Error("Modelo não encontrado"));
		await userEvent.click(await screen.findByRole("button", { name: "Usar: Treino de pressão" }));
		expect(await screen.findByText("Modelo não encontrado")).toBeInTheDocument();
	});
});
