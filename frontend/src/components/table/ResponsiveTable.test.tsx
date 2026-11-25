import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PHONE_QUERY } from "@/hooks/useMediaQuery";
import { type ResponsiveColumn, ResponsiveTable } from "./ResponsiveTable";

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

interface Item {
	id: string;
	name: string;
	price: string;
}

const columns: ResponsiveColumn<Item>[] = [
	{ key: "name", label: "Artigo", render: (i) => i.name },
	{ key: "price", label: "Preço", render: (i) => i.price, card: "amount", align: "end" },
];
const rows: Item[] = [
	{ id: "1", name: "Mochila", price: "25,00 EUR" },
	{ id: "2", name: "Fato de treino", price: "40,00 EUR" },
];

function renderTable(onRowClick?: (i: Item) => void) {
	render(
		<ResponsiveTable
			columns={columns}
			rows={rows}
			rowKey={(i) => i.id}
			onRowClick={onRowClick}
			footer={{ label: "Total", value: "65,00 EUR" }}
		/>,
		{ wrapper: MemoryRouter },
	);
}

describe("ResponsiveTable", () => {
	it("renders a table with a totals row on wider screens", () => {
		// When
		renderTable();

		// Then
		expect(screen.getByRole("columnheader", { name: "Artigo" })).toBeInTheDocument();
		expect(screen.getAllByRole("row")).toHaveLength(4);
		expect(screen.getByText("65,00 EUR")).toBeInTheDocument();
	});

	it("renders one row per item on phones and opens a row", async () => {
		// Given
		vi.stubGlobal("matchMedia", (query: string) => ({
			matches: query === PHONE_QUERY,
			addEventListener: () => {},
			removeEventListener: () => {},
		}));
		const user = userEvent.setup();
		const onRowClick = vi.fn();
		renderTable(onRowClick);

		// When
		await user.click(screen.getByText("Fato de treino"));

		// Then
		expect(screen.queryByRole("table")).toBeNull();
		expect(screen.getAllByRole("listitem")).toHaveLength(2);
		expect(onRowClick).toHaveBeenCalledWith(rows[1]);
		expect(screen.getByText("65,00 EUR")).toBeInTheDocument();
	});
});
