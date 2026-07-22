import { render, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AddAthleteModal } from "./AddAthleteModal";

const mockAthletes = [
	{ id: "ath-1", name: "Tomás Ferreira", birthDate: "2017-03-12", gender: "M" },
	{ id: "ath-2", name: "Beatriz Costa", birthDate: "2016-05-20", gender: "F" },
	{ id: "ath-3", name: "Martim Silva", birthDate: "2015-11-08", gender: "M" },
];

function renderModal(overrides = {}) {
	const props = {
		availableAthletes: mockAthletes,
		onConfirm: vi.fn(),
		onCancel: vi.fn(),
		...overrides,
	};
	const { container } = render(<AddAthleteModal {...props} />);
	// Get the modal container (first child of the fixed overlay)
	const modal = container.querySelector(".fixed") as HTMLElement;
	return { ...props, modal, container };
}

describe("AddAthleteModal", () => {
	it("should render all available athletes", () => {
		const { modal } = renderModal();

		expect(within(modal).getByText("Tomás Ferreira")).toBeInTheDocument();
		expect(within(modal).getByText("Beatriz Costa")).toBeInTheDocument();
		expect(within(modal).getByText("Martim Silva")).toBeInTheDocument();
	});

	it("should filter athletes by search", async () => {
		const user = userEvent.setup();
		const { modal } = renderModal();

		const searchInput = within(modal).getByPlaceholderText("Pesquisar atleta...");
		await user.type(searchInput, "Tomás");

		expect(within(modal).getByText("Tomás Ferreira")).toBeInTheDocument();
		expect(within(modal).queryByText("Beatriz Costa")).not.toBeInTheDocument();
		expect(within(modal).queryByText("Martim Silva")).not.toBeInTheDocument();
	});

	it("should select and deselect athletes", async () => {
		const user = userEvent.setup();
		const { modal } = renderModal();

		const checkboxes = within(modal).getAllByRole("checkbox");
		await user.click(checkboxes[0]);
		await user.click(checkboxes[1]);

		expect(within(modal).getByText("2 selecionados")).toBeInTheDocument();

		await user.click(checkboxes[0]);
		expect(within(modal).getByText("1 selecionado")).toBeInTheDocument();
	});

	it("should call onConfirm with selected athlete IDs", async () => {
		const user = userEvent.setup();
		const { modal, onConfirm } = renderModal();

		const checkboxes = within(modal).getAllByRole("checkbox");
		await user.click(checkboxes[0]);
		await user.click(checkboxes[2]);

		await user.click(within(modal).getByRole("button", { name: "Adicionar" }));

		expect(onConfirm).toHaveBeenCalledWith(["ath-1", "ath-3"]);
	});

	it("should disable confirm button when nothing is selected", () => {
		const { modal } = renderModal();

		const button = within(modal).getByRole("button", { name: "Adicionar" });
		expect(button).toBeDisabled();
	});

	it("should call onCancel when cancel is clicked", async () => {
		const user = userEvent.setup();
		const { modal, onCancel } = renderModal();

		await user.click(within(modal).getByRole("button", { name: "Cancelar" }));

		expect(onCancel).toHaveBeenCalled();
	});

	it("should show empty state when no athletes available", () => {
		const { modal } = renderModal({ availableAthletes: [] });

		expect(within(modal).getByText("Nenhum atleta disponível")).toBeInTheDocument();
	});
});
