import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AddAthleteModal } from "./AddAthleteModal";

const mockAthletes = [
	{ id: "ath-1", name: "Tomás Ferreira", birthDate: "2017-03-12", gender: "M" },
	{ id: "ath-2", name: "Beatriz Costa", birthDate: "2016-05-20", gender: "F" },
	{ id: "ath-3", name: "Martim Silva", birthDate: "2015-11-08", gender: "M" },
];

function renderModal(overrides: Record<string, unknown> = {}) {
	const props = {
		availableAthletes: mockAthletes,
		onConfirm: vi.fn(),
		onCancel: vi.fn(),
		...overrides,
	};
	render(<AddAthleteModal {...props} />);
	return props;
}

describe("AddAthleteModal", () => {
	it("should render all available athletes", () => {
		renderModal();
		expect(screen.getByText("Tomás Ferreira")).toBeInTheDocument();
		expect(screen.getByText("Beatriz Costa")).toBeInTheDocument();
		expect(screen.getByText("Martim Silva")).toBeInTheDocument();
	});

	it("should filter athletes by search", () => {
		renderModal();
		const dialog = screen.getByRole("dialog");
		// Find the search input inside the dialog (not the backdrop)
		const searchInput = dialog.querySelector("input[type='text']") as HTMLInputElement;
		fireEvent.change(searchInput, { target: { value: "Tomás" } });
		// After filtering, only Tomás should appear in visible list labels
		const labels = dialog.querySelectorAll("label span.flex-1");
		const names = Array.from(labels).map((l) => l.textContent);
		expect(names).toContain("Tomás Ferreira");
		expect(names).not.toContain("Beatriz Costa");
		expect(names).not.toContain("Martim Silva");
	});

	it("should select and deselect athletes", async () => {
		const user = userEvent.setup();
		renderModal();
		const checkboxes = screen.getAllByRole("checkbox");
		await user.click(checkboxes[0]);
		await user.click(checkboxes[1]);
		expect(screen.getByText("2 selecionado(s)")).toBeInTheDocument();
		await user.click(checkboxes[0]);
		expect(screen.getByText("1 selecionado(s)")).toBeInTheDocument();
	});

	it("should call onConfirm with selected athlete IDs", async () => {
		const user = userEvent.setup();
		const { onConfirm } = renderModal();
		const checkboxes = screen.getAllByRole("checkbox");
		await user.click(checkboxes[0]);
		await user.click(checkboxes[2]);
		await user.click(screen.getByRole("button", { name: "Adicionar" }));
		expect(onConfirm).toHaveBeenCalledWith(["ath-1", "ath-3"]);
	});

	it("should disable confirm button when nothing is selected", () => {
		renderModal();
		const button = screen.getByRole("button", { name: "Adicionar" });
		expect(button).toBeDisabled();
	});

	it("should call onCancel when cancel is clicked", async () => {
		const user = userEvent.setup();
		const { onCancel } = renderModal();
		await user.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(onCancel).toHaveBeenCalled();
	});

	it("should show empty state when no athletes available", () => {
		renderModal({ availableAthletes: [] });
		expect(screen.getByText("Nenhum atleta disponível")).toBeInTheDocument();
	});
});
