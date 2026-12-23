import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { SortableTable } from "./SortableTable";

afterEach(cleanup);

interface Row {
	name: string;
	goals: number | null;
}
const rows: Row[] = [
	{ name: "Rui", goals: 2 },
	{ name: "Álvaro", goals: null },
	{ name: "Bia", goals: 9 },
];

function show() {
	render(
		<SortableTable<Row>
			label="Por jogador"
			rows={rows}
			rowKey={(r) => r.name}
			sortBy="goals"
			columns={[
				{ key: "name", label: "Jogador", value: (r) => r.name },
				{ key: "goals", label: "Golos", value: (r) => r.goals },
			]}
		/>,
	);
	return () => screen.getAllByRole("rowheader").map((cell) => cell.textContent);
}

describe("SortableTable", () => {
	it("opens with the highest first and what has no value last", () => {
		const names = show();
		expect(names()).toEqual(["Bia", "Rui", "Álvaro"]);
		expect(screen.getByRole("columnheader", { name: /Golos/ })).toHaveAttribute(
			"aria-sort",
			"descending",
		);
	});

	it("turns round on a second click, still with the empty ones last", async () => {
		const names = show();
		await userEvent.click(screen.getByRole("button", { name: /Golos/ }));
		expect(names()).toEqual(["Rui", "Bia", "Álvaro"]);
	});

	it("sorts names from A to Z first, accents in their place", async () => {
		const names = show();
		await userEvent.click(screen.getByRole("button", { name: /Jogador/ }));
		expect(names()).toEqual(["Álvaro", "Bia", "Rui"]);
	});

	it("marks the chosen row, and a column with nothing to sort by has no button", () => {
		render(
			<SortableTable<Row>
				label="Evolução"
				rows={rows}
				rowKey={(r) => r.name}
				sortBy="name"
				selected="Bia"
				columns={[
					{ key: "name", label: "Jogador", value: (r) => r.name },
					{ key: "line", label: "Época", render: () => "~" },
				]}
			/>,
		);
		expect(screen.getAllByRole("rowheader")[0]).toHaveTextContent("Álvaro");
		expect(screen.getByRole("rowheader", { name: "Bia" }).closest("tr")).toHaveClass(
			"bg-surface-container",
		);
		expect(screen.queryByRole("button", { name: "Época" })).not.toBeInTheDocument();
	});
});
