import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PHONE_QUERY } from "@/hooks/useMediaQuery";
import { type ColumnDef, DataTable } from "./DataTable";

// Spy on printTable so we can inspect the export rows the table hands off.
const printTableMock = vi.fn();
vi.mock("./ExportDialog", () => ({
	ExportDialog: () => null,
	printTable: (...args: unknown[]) => printTableMock(...args),
}));

afterEach(() => {
	cleanup();
	printTableMock.mockClear();
});

interface Row {
	id: string;
	name: string;
}

const columns: ColumnDef<"name">[] = [{ key: "name", label: "Nome" }];

// Rows and their export data are aligned by index (rows[i] <-> exportData[i]),
// but the export values are deliberately different from the id order to catch
// any mis-keying.
const rows: Row[] = [
	{ id: "a", name: "Ana" },
	{ id: "b", name: "Bruno" },
	{ id: "c", name: "Carla" },
];
const exportData = [{ name: "Ana" }, { name: "Bruno" }, { name: "Carla" }];

function renderTable() {
	return render(
		<DataTable
			columns={columns}
			rows={rows}
			renderCell={(row, key) => row[key]}
			sortField="name"
			sortDir="asc"
			onSort={vi.fn()}
			onRowClick={vi.fn()}
			exportTitle="Test"
			exportColumns={[{ key: "name", label: "Nome" }]}
			exportData={exportData}
			entityLabel="linhas"
			onBulkDelete={vi.fn()}
		/>,
	);
}

describe("DataTable export mapping", () => {
	it("prints only the selected rows' export data, keyed by row id", async () => {
		// Given
		const user = userEvent.setup();
		renderTable();

		// When: select the first and third rows (Ana and Carla), skipping Bruno
		const checkboxes = screen.getAllByRole("checkbox");
		// checkboxes[0] is the header select-all; rows start at index 1
		await user.click(checkboxes[1]); // Ana
		await user.click(checkboxes[3]); // Carla
		await user.click(screen.getByText("Imprimir", { exact: false }));

		// Then: printTable receives exactly Ana and Carla, not Bruno
		expect(printTableMock).toHaveBeenCalledTimes(1);
		const exportedRows = printTableMock.mock.calls[0][2] as Array<Record<string, string>>;
		expect(exportedRows).toEqual([{ name: "Ana" }, { name: "Carla" }]);
	});

	it("prints all rows when nothing is selected", async () => {
		// Given
		const user = userEvent.setup();
		renderTable();

		// When
		await user.click(screen.getByText("Imprimir", { exact: false }));

		// Then
		const exportedRows = printTableMock.mock.calls[0][2] as Array<Record<string, string>>;
		expect(exportedRows).toEqual(exportData);
	});
});

describe("DataTable selection", () => {
	it("drops selected rows that are no longer listed", async () => {
		const user = userEvent.setup();
		const props = {
			columns,
			renderCell: (row: Row, key: "name") => row[key],
			sortField: "name" as const,
			sortDir: "asc" as const,
			onSort: vi.fn(),
			onRowClick: vi.fn(),
			exportTitle: "Test",
			exportColumns: [{ key: "name", label: "Nome" }],
			entityLabel: "linhas",
			onBulkDelete: vi.fn(),
		};
		const { rerender } = render(<DataTable {...props} rows={rows} exportData={exportData} />);

		const [, ana, bruno] = screen.getAllByRole("checkbox");
		await user.click(ana as HTMLElement);
		await user.click(bruno as HTMLElement);
		expect(screen.getByText("2 selecionado(s)")).toBeInTheDocument();

		// A filter now hides Bruno: only Ana may stay selected.
		rerender(
			<DataTable {...props} rows={rows.filter((r) => r.id !== "b")} exportData={exportData} />,
		);

		expect(screen.getByText("1 selecionado(s)")).toBeInTheDocument();
	});
});

describe("DataTable without bulk handlers", () => {
	const props = {
		columns,
		rows,
		renderCell: (row: Row, key: "name") => row[key],
		sortField: "name" as const,
		sortDir: "asc" as const,
		onSort: vi.fn(),
		onRowClick: vi.fn(),
		exportTitle: "Test",
		exportColumns: [{ key: "name", label: "Nome" }],
		exportData,
		entityLabel: "linhas",
	};

	it("shows neither checkboxes nor the row delete button", async () => {
		const user = userEvent.setup();
		render(<DataTable {...props} />);

		await user.hover(screen.getByText("Ana"));

		expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
		expect(screen.queryByTitle("Eliminar")).not.toBeInTheDocument();
	});

	it("shows checkboxes but no delete button with only bulk actions", async () => {
		const user = userEvent.setup();
		render(<DataTable {...props} renderBulkActions={() => <span>acao</span>} />);

		await user.hover(screen.getByText("Ana"));

		expect(screen.getAllByRole("checkbox")).toHaveLength(4);
		expect(screen.queryByTitle("Eliminar")).not.toBeInTheDocument();
	});

	it("offers a row delete button on every row with onBulkDelete, shown on hover", async () => {
		const user = userEvent.setup();
		render(<DataTable {...props} onBulkDelete={vi.fn()} />);

		const buttons = screen.getAllByTitle("Eliminar");
		expect(buttons).toHaveLength(3);
		buttons.forEach((button) => {
			expect(button).toHaveClass("opacity-0");
		});

		await user.hover(screen.getByText("Ana"));

		expect(screen.getAllByTitle("Eliminar")[0]).toHaveClass("opacity-80");
	});

	it("keeps the row delete button visible on touch screens, where there is no hover", () => {
		render(<DataTable {...props} onBulkDelete={vi.fn()} />);

		for (const button of screen.getAllByTitle("Eliminar")) {
			expect(button.className).toContain("[@media(hover:none)]:opacity-80");
		}
	});
});

describe("DataTable on a phone", () => {
	const original = window.matchMedia;
	afterEach(() => {
		window.matchMedia = original;
	});

	it("lists rows as cards instead of a table", () => {
		// Given: a phone-width screen
		window.matchMedia = vi.fn(
			(query: string) =>
				({
					matches: query === PHONE_QUERY,
					media: query,
					addEventListener: vi.fn(),
					removeEventListener: vi.fn(),
				}) as unknown as MediaQueryList,
		);

		// When
		renderTable();

		// Then
		expect(screen.queryByRole("table")).not.toBeInTheDocument();
		expect(screen.getAllByRole("listitem")).toHaveLength(3);
	});
});
