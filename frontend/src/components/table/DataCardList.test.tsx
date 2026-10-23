import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { t } from "@/i18n";
import { DataCardList } from "./DataCardList";
import type { ColumnDef } from "./DataTable";

type Key = "name" | "sport";
interface Row {
	id: string;
	name: string;
	sport: string;
}

afterEach(() => cleanup());

const columns: ColumnDef<Key>[] = [
	{ key: "name", label: "Nome" },
	{ key: "sport", label: "Modalidade" },
];
const rows: Row[] = [
	{ id: "a", name: "Ana", sport: "Futsal" },
	{ id: "b", name: "Bruno", sport: "Voleibol" },
];

function renderList(overrides: Partial<Parameters<typeof DataCardList<Key, Row>>[0]> = {}) {
	const props = {
		columns,
		rows,
		renderCell: (row: Row, key: Key) => row[key],
		sortField: "name" as Key,
		sortDir: "asc" as const,
		onSort: vi.fn(),
		onRowClick: vi.fn(),
		selectable: true,
		selectedIds: new Set<string>(),
		onToggleSelect: vi.fn(),
		onToggleSelectAll: vi.fn(),
		onDeleteRow: vi.fn(),
		...overrides,
	};
	render(<DataCardList {...props} />);
	return props;
}

describe("DataCardList", () => {
	it("shows one card per row, titled by the first column, with the others labelled", () => {
		// When
		renderList();

		// Then
		const cards = screen.getAllByRole("listitem");
		expect(cards).toHaveLength(2);
		expect(within(cards[0]).getByText("Ana")).toBeInTheDocument();
		expect(within(cards[0]).getByText("Modalidade")).toBeInTheDocument();
		expect(within(cards[0]).getByText("Futsal")).toBeInTheDocument();
	});

	it("opens the row when the card is tapped", async () => {
		// Given
		const user = userEvent.setup();
		const props = renderList();

		// When
		await user.click(screen.getByText("Bruno"));

		// Then
		expect(props.onRowClick).toHaveBeenCalledWith(rows[1]);
	});

	it("selects a row without opening it", async () => {
		// Given
		const user = userEvent.setup();
		const props = renderList();

		// When
		await user.click(screen.getAllByRole("checkbox", { name: t("table.selectRow") })[0]);

		// Then
		expect(props.onToggleSelect).toHaveBeenCalledWith("a");
		expect(props.onRowClick).not.toHaveBeenCalled();
	});

	it("deletes a single row without opening it", async () => {
		// Given
		const user = userEvent.setup();
		const props = renderList();

		// When
		await user.click(screen.getAllByRole("button", { name: t("table.deleteTitle") })[1]);

		// Then
		expect(props.onDeleteRow).toHaveBeenCalledWith("b");
		expect(props.onRowClick).not.toHaveBeenCalled();
	});

	it("sorts by the chosen column and flips the direction", async () => {
		// Given
		const user = userEvent.setup();
		const props = renderList();

		// When
		await user.selectOptions(screen.getByRole("combobox"), "sport");
		await user.click(screen.getByRole("button", { name: t("table.sortAscending") }));

		// Then
		expect(props.onSort).toHaveBeenNthCalledWith(1, "sport");
		expect(props.onSort).toHaveBeenNthCalledWith(2, "name");
	});

	it("offers no selection or delete when the list is read-only", () => {
		// When
		renderList({ selectable: false, onDeleteRow: undefined });

		// Then
		expect(screen.queryByRole("checkbox")).toBeNull();
		expect(screen.queryByRole("button", { name: t("table.deleteTitle") })).toBeNull();
	});
});
