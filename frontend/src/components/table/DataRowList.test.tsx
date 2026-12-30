import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LONG_PRESS_MS } from "@/hooks/useLongPress";
import { t } from "@/i18n";
import { DataRowList } from "./DataRowList";
import type { ColumnDef } from "./DataTable";

type Key = "name" | "parent" | "total" | "status" | "date" | "sport";
interface Row {
	id: string;
	name: string;
	parent: string;
	total: string;
	status: "PENDING" | "COMPLETED";
	date: string;
	sport: string;
}

afterEach(() => {
	cleanup();
	vi.useRealTimers();
});

const columns: ColumnDef<Key>[] = [
	{ key: "name", label: "Nome" },
	{ key: "parent", label: "EE", card: "subtitle" },
	{ key: "total", label: "Total", card: "amount" },
	{ key: "status", label: "Estado", card: "badge" },
	{ key: "date", label: "Data", card: "meta" },
	{ key: "sport", label: "Modalidade" },
];
const rows: Row[] = [
	{
		id: "a",
		name: "Ana",
		parent: "Rita",
		total: "25 €",
		status: "PENDING",
		date: "02/10",
		sport: "Futsal",
	},
	{
		id: "b",
		name: "Bruno",
		parent: "Rui",
		total: "70 €",
		status: "COMPLETED",
		date: "25/08",
		sport: "Xadrez",
	},
	{
		id: "c",
		name: "Carla",
		parent: "Sara",
		total: "45 €",
		status: "COMPLETED",
		date: "20/08",
		sport: "Futsal",
	},
];

const grouping = {
	of: (r: Row) => r.status,
	column: "status" as Key,
	groups: [
		{ key: "PENDING", label: "Pendente", tone: "warning" as const },
		{ key: "COMPLETED", label: "Concluído", tone: "success" as const, collapsed: true },
	],
	summary: (items: Row[]) => `${items.length} itens`,
};

function renderList(overrides: Partial<Parameters<typeof DataRowList<Key, Row>>[0]> = {}) {
	const props = {
		columns,
		rows,
		renderCell: (row: Row, key: Key) => row[key],
		onRowClick: vi.fn(),
		selectable: true,
		selectedIds: new Set<string>(),
		onToggleSelect: vi.fn(),
		onSelectMany: vi.fn(),
		onStartSelecting: vi.fn(),
		...overrides,
	};
	render(<DataRowList {...props} />);
	return props;
}

describe("DataRowList", () => {
	it("shows a two-line row: name and amount, then the person, other fields and date", () => {
		// When
		renderList();

		// Then
		const row = screen.getAllByRole("listitem")[0]!;
		for (const value of ["Ana", "25 €", "Rita", "Futsal", "02/10", "PENDING"]) {
			expect(within(row).getByText(value)).toBeInTheDocument();
		}
		// An unlabelled column keeps its label next to its value.
		expect(within(row).getByText("Modalidade", { exact: false })).toBeInTheDocument();
	});

	it("opens a row on tap and shows no checkboxes outside selection mode", async () => {
		// Given
		const user = userEvent.setup();
		const props = renderList();
		expect(screen.queryByRole("checkbox")).toBeNull();

		// When
		await user.click(screen.getByText("Bruno"));

		// Then
		expect(props.onRowClick).toHaveBeenCalledWith(rows[1]);
	});

	it("starts selecting on a long press without opening the row", () => {
		// Given
		vi.useFakeTimers();
		const props = renderList();
		const row = screen.getAllByRole("listitem")[1]!;

		// When
		fireEvent.pointerDown(row, { clientX: 5, clientY: 5 });
		act(() => vi.advanceTimersByTime(LONG_PRESS_MS));
		fireEvent.pointerUp(row);
		fireEvent.click(row);

		// Then
		expect(props.onStartSelecting).toHaveBeenCalledWith("b");
		expect(props.onRowClick).not.toHaveBeenCalled();
	});

	it("in selection mode a tap selects instead of opening", async () => {
		// Given
		const user = userEvent.setup();
		const props = renderList({ selecting: true });

		// When
		await user.click(screen.getByText("Carla"));

		// Then
		expect(props.onToggleSelect).toHaveBeenCalledWith("c");
		expect(props.onRowClick).not.toHaveBeenCalled();
	});

	it("groups rows by status, leaves the status out of rows and folds done groups", async () => {
		// Given
		const user = userEvent.setup();
		renderList({ grouping });
		const pending = screen.getByRole("region", { name: "Pendente" });
		const done = screen.getByRole("region", { name: "Concluído" });
		expect(within(pending).getByText("Ana")).toBeInTheDocument();
		expect(within(pending).queryByText("PENDING")).toBeNull();
		expect(within(done).getByText("2 itens")).toBeInTheDocument();
		expect(within(done).queryByText("Bruno")).toBeNull();

		// When
		await user.click(within(done).getByRole("button", { expanded: false }));

		// Then
		expect(within(done).getByText("Bruno")).toBeInTheDocument();
	});

	it("does not fold the only group left, e.g. after filtering", () => {
		// When
		renderList({ grouping, rows: rows.filter((r) => r.status === "COMPLETED") });

		// Then
		expect(screen.getByText("Bruno")).toBeInTheDocument();
	});

	it("selects a whole group from its header in selection mode", async () => {
		// Given
		const user = userEvent.setup();
		const props = renderList({ grouping, selecting: true });

		// When
		await user.click(
			screen.getByRole("checkbox", { name: t("table.selectGroup", { group: "Concluído" }) }),
		);

		// Then
		expect(props.onSelectMany).toHaveBeenCalledWith(["b", "c"], true);
	});

	it("offers no selection when the list is read-only", () => {
		// When
		renderList({ selectable: false, selectedIds: new Set(["a"]) });

		// Then
		expect(screen.queryByRole("checkbox")).toBeNull();
	});
});
