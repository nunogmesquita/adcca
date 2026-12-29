import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router";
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

function Location() {
	return <output>{useLocation().pathname}</output>;
}

function renderTable(rowHref?: (i: Item) => string) {
	render(
		<MemoryRouter>
			<ResponsiveTable columns={columns} rows={rows} rowKey={(i) => i.id} rowHref={rowHref} />
			<Location />
		</MemoryRouter>,
	);
}

describe("ResponsiveTable", () => {
	it("renders a table on wider screens, whose rows are links when they have a page", () => {
		// When
		renderTable((i) => `/artigos/${i.id}`);

		// Then
		expect(screen.getByRole("columnheader", { name: "Artigo" })).toBeInTheDocument();
		expect(screen.getAllByRole("row")).toHaveLength(3);
		expect(screen.getAllByRole("link", { hidden: true })[0]).toHaveAttribute("href", "/artigos/1");
	});

	it("renders one row per item on phones and opens a row", async () => {
		// Given
		vi.stubGlobal("matchMedia", (query: string) => ({
			matches: query === PHONE_QUERY,
			addEventListener: () => {},
			removeEventListener: () => {},
		}));
		const user = userEvent.setup();
		renderTable((i) => `/artigos/${i.id}`);

		// When
		await user.click(screen.getByText("Fato de treino"));

		// Then
		expect(screen.queryByRole("table")).toBeNull();
		expect(screen.getAllByRole("listitem")).toHaveLength(2);
		expect(screen.getByRole("status")).toHaveTextContent("/artigos/2");
	});
});
