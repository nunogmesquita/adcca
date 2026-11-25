import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PHONE_QUERY } from "@/hooks/useMediaQuery";
import { t } from "@/i18n";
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
		{ wrapper: MemoryRouter },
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
		await user.click(screen.getByRole("button", { name: "Imprimir (2)" }));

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
		await user.click(screen.getByRole("button", { name: "Imprimir" }));

		// Then
		const exportedRows = printTableMock.mock.calls[0][2] as Array<Record<string, string>>;
		expect(exportedRows).toEqual(exportData);
	});
});

describe("DataTable selection", () => {
	it("keeps print and export out of the selection bar, since the toolbar already has them", async () => {
		// Given
		const user = userEvent.setup();
		renderTable();

		// When
		await user.click(screen.getAllByRole("checkbox")[1] as HTMLElement);

		// Then
		const bar = screen.getByRole("region", { name: t("table.selectionActions") });
		expect(within(bar).queryByRole("button", { name: /Imprimir|Exportar/ })).toBeNull();
		expect(
			within(bar).getByRole("button", { name: t("table.deleteSelected") }),
		).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Imprimir (1)" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Exportar (1)" })).toBeInTheDocument();
	});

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
		const { rerender } = render(<DataTable {...props} rows={rows} exportData={exportData} />, {
			wrapper: MemoryRouter,
		});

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
		render(<DataTable {...props} />, { wrapper: MemoryRouter });

		await user.hover(screen.getByText("Ana"));

		expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
		expect(screen.queryByTitle("Eliminar")).not.toBeInTheDocument();
	});

	it("shows checkboxes but no delete button with only bulk actions", async () => {
		const user = userEvent.setup();
		render(
			<DataTable {...props} bulkActions={() => [{ key: "a", label: "acao", onSelect: vi.fn() }]} />,
			{ wrapper: MemoryRouter },
		);

		await user.hover(screen.getByText("Ana"));

		expect(screen.getAllByRole("checkbox")).toHaveLength(4);
		expect(screen.queryByTitle("Eliminar")).not.toBeInTheDocument();
	});

	it("offers a row delete button on every row with onBulkDelete, shown on hover", async () => {
		const user = userEvent.setup();
		render(<DataTable {...props} onBulkDelete={vi.fn()} />, { wrapper: MemoryRouter });

		const buttons = screen.getAllByTitle("Eliminar");
		expect(buttons).toHaveLength(3);
		buttons.forEach((button) => {
			expect(button).toHaveClass("opacity-0");
		});

		await user.hover(screen.getByText("Ana"));

		expect(screen.getAllByTitle("Eliminar")[0]).toHaveClass("opacity-80");
	});

	it("keeps the row delete button visible on touch screens, where there is no hover", () => {
		render(<DataTable {...props} onBulkDelete={vi.fn()} />, { wrapper: MemoryRouter });

		for (const button of screen.getAllByTitle("Eliminar")) {
			expect(button.className).toContain("[@media(hover:none)]:opacity-80");
		}
	});
});

describe("DataTable results bar", () => {
	it("counts the rows, and how many of the total when filtered", () => {
		// When
		const { rerender } = renderTable();

		// Then
		expect(screen.getByText("3 linhas")).toBeInTheDocument();

		// When: a filter left 3 of 5
		rerender(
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
				totalCount={5}
			/>,
			{ wrapper: MemoryRouter },
		);

		// Then
		expect(screen.getByText("3 de 5 linhas")).toBeInTheDocument();
	});

	it("shows page bulk actions before delete in the selection bar", async () => {
		// Given
		const user = userEvent.setup();
		const onSelect = vi.fn();
		render(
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
				bulkActions={(ids) => [{ key: "x", label: "Estado", onSelect: () => onSelect(ids) }]}
			/>,
			{ wrapper: MemoryRouter },
		);
		expect(screen.queryByRole("region", { name: t("table.selectionActions") })).toBeNull();

		// When
		await user.click(screen.getAllByRole("checkbox")[2]); // Bruno
		const bar = screen.getByRole("region", { name: t("table.selectionActions") });
		await user.click(within(bar).getByRole("button", { name: "Estado" }));

		// Then
		expect(onSelect).toHaveBeenCalledWith(new Set(["b"]));
		expect(within(bar).getByText(t("table.selectedCount", { count: "1" }))).toBeInTheDocument();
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

	it("has no fields tool", async () => {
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
		const user = userEvent.setup();
		renderTable();

		// When
		await user.click(screen.getByRole("button", { name: t("table.listTools") }));

		// Then
		expect(screen.getByRole("button", { name: t("table.sortBy") })).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Campos visíveis" })).not.toBeInTheDocument();
	});

	describe("with columns the phone card leaves out", () => {
		type Key = "name" | "program" | "nif";
		const wideColumns: ColumnDef<Key>[] = [
			{ key: "name", label: "Nome", toggleable: false },
			{ key: "program", label: "Programa", priority: "low", card: "hidden" },
			{ key: "nif", label: "NIF", defaultVisible: false },
		];

		function renderWide() {
			// A phone also matches the wider "below laptop" query that hides low-priority columns.
			window.matchMedia = vi.fn(
				(query: string) =>
					({
						matches: true,
						media: query,
						addEventListener: vi.fn(),
						removeEventListener: vi.fn(),
					}) as unknown as MediaQueryList,
			);
			render(
				<DataTable
					columns={wideColumns}
					rows={rows}
					renderCell={(row) => row.name}
					sortField="name"
					sortDir="asc"
					onSort={vi.fn()}
					onRowClick={vi.fn()}
					exportTitle="Test"
					exportColumns={wideColumns.map(({ key, label }) => ({ key, label }))}
					exportData={exportData}
					entityLabel="linhas"
				/>,
				{ wrapper: MemoryRouter },
			);
		}

		it("still sorts by a column missing from the card", async () => {
			const user = userEvent.setup();
			renderWide();

			await user.click(screen.getByRole("button", { name: t("table.listTools") }));
			await user.click(screen.getByRole("button", { name: t("table.sortBy") }));

			const sheet = screen.getByRole("dialog", { name: t("table.sortBy") });
			expect(within(sheet).getByRole("radio", { name: "Programa" })).toBeInTheDocument();
			expect(within(sheet).queryByRole("radio", { name: "NIF" })).not.toBeInTheDocument();
		});

		it("still prints a column missing from the card", async () => {
			const user = userEvent.setup();
			renderWide();

			await user.click(screen.getByRole("button", { name: t("table.listTools") }));
			await user.click(screen.getByRole("button", { name: t("table.print") }));

			const printed = printTableMock.mock.calls[0][1] as Array<{ key: string }>;
			expect(printed.map((c) => c.key)).toEqual(["name", "program"]);
		});
	});

	it("sorts from a sheet: the column, then the direction", async () => {
		// Given
		window.matchMedia = vi.fn(
			(query: string) =>
				({
					matches: query === PHONE_QUERY,
					media: query,
					addEventListener: vi.fn(),
					removeEventListener: vi.fn(),
				}) as unknown as MediaQueryList,
		);
		const user = userEvent.setup();
		const onSort = vi.fn();
		render(
			<DataTable
				columns={[...columns, { key: "sport" as "name", label: "Modalidade" }]}
				rows={rows}
				renderCell={(row, key) => row[key]}
				sortField="name"
				sortDir="asc"
				onSort={onSort}
				onRowClick={vi.fn()}
				exportTitle="Test"
				exportColumns={[{ key: "name", label: "Nome" }]}
				exportData={exportData}
				entityLabel="linhas"
			/>,
			{ wrapper: MemoryRouter },
		);

		// When
		await user.click(screen.getByRole("button", { name: t("table.listTools") }));
		await user.click(screen.getByRole("button", { name: t("table.sortBy") }));
		const sheet = screen.getByRole("dialog", { name: t("table.sortBy") });
		await user.click(within(sheet).getByRole("radio", { name: "Modalidade" }));
		await user.click(within(sheet).getByRole("button", { name: t("table.descending") }));

		// Then
		expect(onSort).toHaveBeenNthCalledWith(1, "sport");
		expect(onSort).toHaveBeenNthCalledWith(2, "name");
	});
});

describe("DataTable on a tablet", () => {
	const original = window.matchMedia;
	afterEach(() => {
		window.matchMedia = original;
	});

	it("starts with low-priority columns hidden", () => {
		// Given: below laptop width, above phone width
		window.matchMedia = vi.fn(
			(query: string) =>
				({
					matches: query === "(max-width: 1023px)",
					media: query,
					addEventListener: vi.fn(),
					removeEventListener: vi.fn(),
				}) as unknown as MediaQueryList,
		);

		// When
		render(
			<DataTable
				columns={[
					{ key: "name", label: "Nome" },
					{ key: "id" as "name", label: "Código", priority: "low" },
				]}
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
			/>,
			{ wrapper: MemoryRouter },
		);

		// Then
		expect(screen.getByRole("columnheader", { name: /^Nome/ })).toBeInTheDocument();
		expect(screen.queryByRole("columnheader", { name: /^Código/ })).toBeNull();
	});
});

describe("DataTable column button", () => {
	it("is an icon-only button, left of the result count and toggles the column picker", async () => {
		// Given
		const user = userEvent.setup();
		renderTable();

		// When
		const button = screen.getByRole("button", { name: t("table.columns") });

		// Then: it sits before the count, and shows no visible text
		const count = screen.getByText(/linhas/);
		expect(button.compareDocumentPosition(count) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(button).toHaveAttribute("aria-expanded", "false");
		expect(button).not.toHaveTextContent(t("table.columns"));

		// When
		await user.click(button);

		// Then
		expect(button).toHaveAttribute("aria-expanded", "true");
	});
});

describe("DataTable row links", () => {
	it("makes every cell of a row a real link to its page, so it opens in a new tab like any link", () => {
		render(
			<DataTable
				columns={columns}
				rows={rows}
				renderCell={(row, key) => row[key]}
				sortField="name"
				sortDir="asc"
				onSort={vi.fn()}
				rowHref={(r) => `/admin/x/${r.id}`}
				exportTitle="Test"
				exportColumns={[{ key: "name", label: "Nome" }]}
				exportData={exportData}
				entityLabel="linhas"
			/>,
			{ wrapper: MemoryRouter },
		);

		const cell = screen.getByText("Ana").closest("td") as HTMLElement;
		expect(cell.querySelector("a")).toHaveAttribute("href", "/admin/x/a");
	});
});
