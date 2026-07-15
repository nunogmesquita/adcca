import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExportDialog } from "./ExportDialog";

afterEach(() => {
	cleanup();
});

const columns = [
	{ key: "name", label: "Nome" },
	{ key: "email", label: "Email" },
	{ key: "sport", label: "Modalidade" },
];

const data = [
	{ name: "João Silva", email: "joao@test.com", sport: "Futsal" },
	{ name: "Maria Costa", email: "maria@test.com", sport: "Voleibol" },
];

function renderDialog(props: Partial<Parameters<typeof ExportDialog>[0]> = {}) {
	return render(
		<ExportDialog
			title="Test Export"
			columns={columns}
			defaultSelected={["name", "email", "sport"]}
			data={data}
			onClose={() => {}}
			{...props}
		/>,
	);
}

describe("ExportDialog", () => {
	it("Should render title and column checkboxes", () => {
		// Given / When
		renderDialog();

		// Then
		expect(screen.getByText("Exportar dados")).toBeInTheDocument();
		expect(screen.getByText("Test Export")).toBeInTheDocument();
		expect(screen.getByText("Nome")).toBeInTheDocument();
		expect(screen.getByText("Email")).toBeInTheDocument();
		expect(screen.getByText("Modalidade")).toBeInTheDocument();
	});

	it("Should show record count and selected field count", () => {
		// Given / When
		renderDialog({ defaultSelected: ["name", "email"] });

		// Then
		expect(screen.getByText("2 registos · 2 campos selecionados")).toBeInTheDocument();
	});

	it("Should allow toggling column selection", async () => {
		// Given
		const user = userEvent.setup();
		renderDialog();

		// When — uncheck "Email"
		const checkboxes = screen.getAllByRole("checkbox");
		const emailCheckbox = checkboxes[1]; // name=0, email=1, sport=2
		// biome-ignore lint/style/noNonNullAssertion: index is known
		await user.click(emailCheckbox!);

		// Then
		expect(screen.getByText("2 registos · 2 campos selecionados")).toBeInTheDocument();
	});

	it("Should select all columns when clicking Todos", async () => {
		// Given
		const user = userEvent.setup();
		renderDialog({ defaultSelected: ["name"] });

		// When
		const todosButton = screen.getAllByRole("button").find((b) => b.textContent === "Todos");
		// biome-ignore lint/style/noNonNullAssertion: button is always rendered
		await user.click(todosButton!);

		// Then
		expect(screen.getByText("2 registos · 3 campos selecionados")).toBeInTheDocument();
	});

	it("Should clear selection to pinned columns when clicking Limpar", async () => {
		// Given
		const user = userEvent.setup();
		renderDialog({ pinnedColumns: ["name"] });

		// When
		const limparButton = screen.getAllByRole("button").find((b) => b.textContent === "Limpar");
		// biome-ignore lint/style/noNonNullAssertion: button is always rendered
		await user.click(limparButton!);

		// Then
		expect(screen.getByText("2 registos · 1 campos selecionados")).toBeInTheDocument();
	});

	it("Should not allow unchecking pinned columns", async () => {
		// Given
		renderDialog({ pinnedColumns: ["name"] });

		// When — try to click the pinned "Nome" checkbox (disabled)
		const checkboxes = screen.getAllByRole("checkbox");
		// biome-ignore lint/style/noNonNullAssertion: index is known
		const nameCheckbox = checkboxes[0]!;

		// Then — it should be disabled and checked
		expect(nameCheckbox).toBeChecked();
		expect(nameCheckbox).toBeDisabled();
		// Still 3 selected
		expect(screen.getByText("2 registos · 3 campos selecionados")).toBeInTheDocument();
	});

	it("Should call onClose when Cancel is clicked", async () => {
		// Given
		const onClose = vi.fn();
		const user = userEvent.setup();
		renderDialog({ onClose });

		// When
		const cancelButton = screen.getAllByRole("button").find((b) => b.textContent === "Cancelar");
		// biome-ignore lint/style/noNonNullAssertion: button is always rendered
		await user.click(cancelButton!);

		// Then
		expect(onClose).toHaveBeenCalledTimes(1);
	});

	it("Should call onClose when Exportar is clicked", async () => {
		// Given
		const onClose = vi.fn();
		const user = userEvent.setup();

		// Mock URL.createObjectURL and URL.revokeObjectURL for CSV export
		global.URL.createObjectURL = vi.fn(() => "blob:mock");
		global.URL.revokeObjectURL = vi.fn();

		renderDialog({ onClose });

		// When — export CSV (default format)
		const exportButton = screen
			.getAllByRole("button")
			.find((b) => b.textContent?.includes("Exportar CSV"));
		// biome-ignore lint/style/noNonNullAssertion: button is always rendered
		await user.click(exportButton!);

		// Then
		expect(onClose).toHaveBeenCalledTimes(1);
	});

	it("Should default to CSV format", () => {
		// Given / When
		renderDialog();

		// Then
		const radios = screen.getAllByRole("radio");
		const csvRadio = radios.find((r) => r.getAttribute("value") === "csv");
		expect(csvRadio).toBeChecked();
	});

	it("Should switch to PDF format when selected", async () => {
		// Given
		const user = userEvent.setup();
		renderDialog();

		// When
		const radios = screen.getAllByRole("radio");
		const pdfRadio = radios.find((r) => r.getAttribute("value") === "pdf");
		// biome-ignore lint/style/noNonNullAssertion: radio is always rendered
		await user.click(pdfRadio!);

		// Then
		const exportButton = screen
			.getAllByRole("button")
			.find((b) => b.textContent?.includes("Exportar PDF"));
		expect(exportButton).toBeInTheDocument();
	});
});
