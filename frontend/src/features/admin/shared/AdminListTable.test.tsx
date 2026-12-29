import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminFilterBar } from "./AdminFilterBar";
import { AdminListTable } from "./AdminListTable";
import { type AdminListConfig, useAdminList } from "./useAdminList";

vi.mock("@/api/seasons", () => ({ fetchActiveSeasonName: vi.fn().mockResolvedValue(null) }));

type Person = { id: string; name: string; sport: string; fee: string };
type Field = "name" | "sport" | "fee";

const people: Person[] = [
	{ id: "1", name: "Vicente", sport: "Futsal", fee: "30 €" },
	{ id: "2", name: "Ana", sport: "Xadrez", fee: "20 €" },
];

const config: AdminListConfig<Person, Field> = {
	fetchFn: async () => people,
	columns: [
		{ key: "name", label: "Nome", toggleable: false },
		{ key: "sport", label: "Modalidade" },
		{ key: "fee", label: "Mensalidade" },
	],
	getSortValue: (p, field) => p[field],
	exportMapper: (p) => ({ name: p.name, sport: p.sport, fee: p.fee }),
	defaultSortField: "name",
	searchPlaceholder: "Procurar por nome",
	matchesSearch: (p, q) => p.name.toLowerCase().includes(q),
	matchesFilter: (p, _key, value) => p.sport === value,
	filters: [
		{
			key: "sport",
			label: "Modalidade",
			placeholder: "Todas",
			options: [{ value: "Futsal", label: "Futsal" }],
		},
	],
};

function People({ coach = false }: Readonly<{ coach?: boolean }>) {
	const list = useAdminList<Person, Field>(config);
	return (
		<>
			<AdminFilterBar list={list} filters={coach ? [] : undefined} />
			<AdminListTable
				list={list}
				columns={coach ? config.columns.filter((c) => c.key !== "fee") : undefined}
				renderCell={(p, key) => p[key]}
				exportTitle="Pessoas"
				entityLabel="pessoas"
			/>
		</>
	);
}

const names = () =>
	screen
		.getAllByRole("row")
		.slice(1)
		.map((row) => within(row).getByText(/Vicente|Ana/).textContent);

afterEach(() => {
	cleanup();
	sessionStorage.clear();
});

describe("an admin list's bar and table", () => {
	it("draws the list's columns and rows in its order, and sorts them", async () => {
		render(<People />, { wrapper: MemoryRouter });
		expect(await screen.findByText("Vicente")).toBeInTheDocument();
		expect(names()).toEqual(["Ana", "Vicente"]);

		await userEvent.click(screen.getByRole("button", { name: /Nome/ }));

		expect(names()).toEqual(["Vicente", "Ana"]);
	});

	it("narrows the rows by search and counts them against the whole list", async () => {
		render(<People />, { wrapper: MemoryRouter });
		await screen.findByText("Vicente");

		await userEvent.type(screen.getByPlaceholderText("Procurar por nome"), "vic");

		expect(names()).toEqual(["Vicente"]);
		expect(screen.getByText(/1 de 2 pessoas/)).toBeInTheDocument();
	});

	it("narrows the rows by the list's filters", async () => {
		render(<People />, { wrapper: MemoryRouter });
		await screen.findByText("Ana");

		await userEvent.selectOptions(screen.getByLabelText("Modalidade"), "Futsal");

		expect(names()).toEqual(["Vicente"]);
	});

	it("leaves out the columns and filters the page holds back", async () => {
		render(<People coach />, { wrapper: MemoryRouter });
		await screen.findByText("Ana");

		expect(screen.queryByText("30 €")).toBeNull();
		expect(screen.queryByLabelText("Modalidade")).toBeNull();
	});
});
