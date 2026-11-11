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
		expect(emailCheckbox).toBeDefined();
		await user.click(emailCheckbox as HTMLElement);

		// Then
		expect(screen.getByText("2 registos · 2 campos selecionados")).toBeInTheDocument();
	});

	it("Should select all columns when clicking Todos", async () => {
		// Given
		const user = userEvent.setup();
		renderDialog({ defaultSelected: ["name"] });

		// When
		await user.click(screen.getByRole("button", { name: "Todos" }));

		// Then
		expect(screen.getByText("2 registos · 3 campos selecionados")).toBeInTheDocument();
	});

	it("Should clear selection to pinned columns when clicking Limpar", async () => {
		// Given
		const user = userEvent.setup();
		renderDialog({ pinnedColumns: ["name"] });

		// When
		await user.click(screen.getByRole("button", { name: "Limpar" }));

		// Then
		expect(screen.getByText("2 registos · 1 campos selecionados")).toBeInTheDocument();
	});

	it("Should not allow unchecking pinned columns", async () => {
		// Given
		renderDialog({ pinnedColumns: ["name"] });

		// When — try to click the pinned "Nome" checkbox (disabled)
		const checkboxes = screen.getAllByRole("checkbox");
		const nameCheckbox = checkboxes[0];
		expect(nameCheckbox).toBeDefined();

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
		await user.click(screen.getByRole("button", { name: "Cancelar" }));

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
		await user.click(screen.getByRole("button", { name: /Exportar CSV/ }));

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
		expect(pdfRadio).toBeDefined();
		await user.click(pdfRadio as HTMLElement);

		// Then
		expect(screen.getByRole("button", { name: /Exportar PDF/ })).toBeInTheDocument();
	});
});

describe("ExportDialog subsets", () => {
	const subsets = [
		{
			key: "sport",
			label: "Por modalidade",
			options: [
				{ value: "Futsal", label: "Futsal" },
				{ value: "Voleibol", label: "Voleibol" },
			],
			matches: (row: Record<string, string>, value: string) => row.sport === value,
		},
	];

	it("Should count only the rows of the picked sport", async () => {
		// Given
		const user = userEvent.setup();
		renderDialog({ subsets });

		// When
		await user.click(screen.getByRole("radio", { name: "Por modalidade" }));
		await user.click(screen.getByRole("checkbox", { name: "Futsal" }));

		// Then
		expect(screen.getByText("1 registos · 3 campos selecionados")).toBeInTheDocument();
	});

	it("Should keep every row when no subset is chosen", () => {
		// Given / When
		renderDialog({ subsets });

		// Then
		expect(screen.getByText("2 registos · 3 campos selecionados")).toBeInTheDocument();
	});
});
