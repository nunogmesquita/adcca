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
		onAdd: vi.fn(),
		onClose: vi.fn(),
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
		fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Tomás" } });
		expect(screen.getByText("Tomás Ferreira")).toBeInTheDocument();
		expect(screen.queryByText("Beatriz Costa")).not.toBeInTheDocument();
		expect(screen.queryByText("Martim Silva")).not.toBeInTheDocument();
	});

	it("should select and deselect athletes", async () => {
		const user = userEvent.setup();
		renderModal();
		const checkboxes = screen.getAllByRole("checkbox");
		await user.click(checkboxes[0]!);
		await user.click(checkboxes[1]!);
		expect(screen.getByText("2 selecionado(s)")).toBeInTheDocument();
		await user.click(checkboxes[0]!);
		expect(screen.getByText("1 selecionado(s)")).toBeInTheDocument();
	});

	it("should call onAdd with selected athlete IDs", async () => {
		const user = userEvent.setup();
		const { onAdd } = renderModal();
		const checkboxes = screen.getAllByRole("checkbox");
		await user.click(checkboxes[0]!);
		await user.click(checkboxes[2]!);
		await user.click(screen.getByRole("button", { name: "Adicionar" }));
		expect(onAdd).toHaveBeenCalledWith(["ath-1", "ath-3"]);
	});

	it("does not add who is ticked when Enter is pressed in the search box", async () => {
		const { onAdd } = renderModal();
		await userEvent.click(screen.getAllByRole("checkbox")[0]!);
		await userEvent.type(screen.getByRole("searchbox"), "Martim{Enter}");
		expect(onAdd).not.toHaveBeenCalled();
	});

	it("should disable confirm button when nothing is selected", () => {
		renderModal();
		const button = screen.getByRole("button", { name: "Adicionar" });
		expect(button).toBeDisabled();
	});

	it("should call onClose when cancel is clicked", async () => {
		const user = userEvent.setup();
		const { onClose } = renderModal();
		await user.click(screen.getByRole("button", { name: "Cancelar" }));
		expect(onClose).toHaveBeenCalled();
	});

	it("should show empty state when no athletes available", () => {
		renderModal({ availableAthletes: [] });
		expect(screen.getByText("Nenhum atleta disponível")).toBeInTheDocument();
	});
});
