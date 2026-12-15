import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DocumentsDropdown, documentMenuActions } from "./DocumentsDropdown";

afterEach(() => {
	cleanup();
});

describe("DocumentsDropdown", () => {
	it("still shows the button when nothing can be downloaded yet, and says so in the menu", async () => {
		const user = userEvent.setup();
		render(
			<DocumentsDropdown
				items={[
					{ key: "a", label: "Fotos", count: 0, onClick: vi.fn() },
					{ key: "b", label: "CC", count: 0, onClick: vi.fn() },
				]}
			/>,
		);
		await user.click(screen.getByText("Documentos"));
		expect(screen.getByText("Sem documentos para descarregar")).toBeInTheDocument();
		expect(screen.queryByText("Fotos")).not.toBeInTheDocument();
	});

	it("renders the Documentos button when at least one item has a positive count", () => {
		render(
			<DocumentsDropdown
				items={[
					{ key: "a", label: "Fotos", count: 3, onClick: vi.fn() },
					{ key: "b", label: "CC", count: 0, onClick: vi.fn() },
				]}
			/>,
		);
		expect(screen.getByText("Documentos")).toBeInTheDocument();
	});

	it("only shows items with a positive count in the menu", async () => {
		const user = userEvent.setup();
		render(
			<DocumentsDropdown
				items={[
					{ key: "a", label: "Fotos", count: 3, onClick: vi.fn() },
					{ key: "b", label: "CC", count: 0, onClick: vi.fn() },
				]}
			/>,
		);
		await user.click(screen.getByText("Documentos"));
		expect(screen.getByText("Fotos")).toBeInTheDocument();
		expect(screen.queryByText("CC")).not.toBeInTheDocument();
	});

	it("shows count next to each item label", async () => {
		const user = userEvent.setup();
		render(
			<DocumentsDropdown items={[{ key: "a", label: "Fotos", count: 5, onClick: vi.fn() }]} />,
		);
		await user.click(screen.getByText("Documentos"));
		expect(screen.getByText("(5)")).toBeInTheDocument();
	});

	it("calls the item's onClick and closes the menu when clicked", async () => {
		const user = userEvent.setup();
		const onClick = vi.fn();
		render(<DocumentsDropdown items={[{ key: "a", label: "Fotos", count: 5, onClick }]} />);
		await user.click(screen.getByText("Documentos"));
		await user.click(screen.getByText("Fotos"));
		expect(onClick).toHaveBeenCalledTimes(1);
		expect(screen.queryByText("Fotos")).not.toBeInTheDocument();
	});

	it("closes the menu when clicking outside", async () => {
		const user = userEvent.setup();
		render(
			<DocumentsDropdown items={[{ key: "a", label: "Fotos", count: 5, onClick: vi.fn() }]} />,
		);
		await user.click(screen.getByText("Documentos"));
		expect(screen.getByText("Fotos")).toBeInTheDocument();
		await user.click(screen.getByLabelText("Fechar"));
		expect(screen.queryByText("Fotos")).not.toBeInTheDocument();
	});
});

describe("documentMenuActions", () => {
	it("turns the documents with a count into menu items", () => {
		// Given
		const onClick = vi.fn();

		// When
		const actions = documentMenuActions([
			{ key: "cc", label: "Cartão de Cidadão", count: 3, onClick },
			{ key: "fotos", label: "Fotos", count: 0, onClick: vi.fn() },
		]);
		actions[0]?.onSelect();

		// Then
		expect(actions.map((a) => a.label)).toEqual(["Cartão de Cidadão (3)"]);
		expect(onClick).toHaveBeenCalled();
	});
});
