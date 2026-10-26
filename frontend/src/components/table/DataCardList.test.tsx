import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { t } from "@/i18n";
import { DataCardList } from "./DataCardList";
import type { ColumnDef } from "./DataTable";

type Key = "name" | "sport" | "status" | "parent" | "total" | "date";
interface Row {
	id: string;
	name: string;
	sport: string;
	status?: string;
	parent?: string;
	total?: string;
	date?: string;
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
		onRowClick: vi.fn(),
		selectable: true,
		selectedIds: new Set<string>(),
		onToggleSelect: vi.fn(),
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

	it("offers no selection when the list is read-only", () => {
		// When
		renderList({ selectable: false });

		// Then
		expect(screen.queryByRole("checkbox")).toBeNull();
	});

	it("places columns by their card role", () => {
		// When
		renderList({
			columns: [
				{ key: "name", label: "Nome" },
				{ key: "status", label: "Estado", card: "badge" },
				{ key: "parent", label: "EE", card: "subtitle" },
				{ key: "total", label: "Total", card: "amount" },
				{ key: "date", label: "Data", card: "meta" },
				{ key: "sport", label: "Modalidade", card: "hidden" },
			],
			rows: [
				{
					id: "a",
					name: "Ana",
					sport: "Futsal",
					status: "Pendente",
					parent: "Rita",
					total: "65,00 EUR",
					date: "23/10/2026",
				},
			],
		});

		// Then: no labelled grid; every value present, the hidden one left out
		const card = screen.getByRole("listitem");
		expect(within(card).queryByRole("term")).toBeNull();
		for (const value of ["Ana", "Pendente", "Rita", "65,00 EUR", "23/10/2026"]) {
			expect(within(card).getByText(value)).toBeInTheDocument();
		}
		expect(within(card).queryByText("Futsal")).toBeNull();
	});
});
