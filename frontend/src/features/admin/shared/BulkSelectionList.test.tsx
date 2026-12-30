import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { BulkSelectionList, type SelectionGroup, type SelectionItem } from "./BulkSelectionList";
import { useCheckboxSet } from "./useCheckboxSet";

const ANA = { id: "1", name: "Ana" };
const BRUNO = { id: "2", name: "Bruno" };
const CARLA = { id: "3", name: "Carla" };
const PEOPLE = [ANA, BRUNO, CARLA];
const GROUPS = [
	{ key: "f", label: "Futsal (2)", items: [ANA, BRUNO], zipName: "futsal.zip" },
	{ key: "x", label: "Xadrez (1)", items: [CARLA], zipName: "xadrez.zip" },
];

function List({ groups }: { groups?: SelectionGroup<SelectionItem>[] }) {
	const selection = useCheckboxSet(PEOPLE.map((p) => p.id));
	return (
		<BulkSelectionList
			items={PEOPLE}
			selection={selection}
			groups={groups}
			actions={<button type="button">Tudo</button>}
			groupActions={(group) => <button type="button">{group.zipName}</button>}
			note={(p) => p === BRUNO && <span>sem documento</span>}
		/>
	);
}

const box = (name: RegExp | string) => screen.getByRole<HTMLInputElement>("checkbox", { name });
const ticked = () =>
	["Ana", /^Bruno/, "Carla"].map((name) => box(name).checked).map((on) => (on ? "x" : "-"));

afterEach(cleanup);

describe("BulkSelectionList", () => {
	it("starts with everyone ticked, and ticks or clears them all at once", async () => {
		render(<List />);
		expect(ticked()).toEqual(["x", "x", "x"]);
		await userEvent.click(box("Selecionar todos (3)"));
		expect(ticked()).toEqual(["-", "-", "-"]);
		await userEvent.click(box("Selecionar todos (3)"));
		expect(ticked()).toEqual(["x", "x", "x"]);
	});

	it("ticks one by one", async () => {
		render(<List />);
		await userEvent.click(box("Ana"));
		expect(ticked()).toEqual(["-", "x", "x"]);
		expect(box(/Selecionar todos/)).not.toBeChecked();
	});

	it("ticks a section as a whole, and shows when only part of it is", async () => {
		render(<List groups={GROUPS} />);
		await userEvent.click(box("Futsal (2)"));
		expect(ticked()).toEqual(["-", "-", "x"]);
		await userEvent.click(box("Ana"));
		expect(box("Futsal (2)").indeterminate).toBe(true);
		await userEvent.click(box("Futsal (2)"));
		expect(ticked()).toEqual(["x", "x", "x"]);
	});

	it("shows the actions, each section's own and a note on a row", () => {
		render(<List groups={GROUPS} />);
		expect(screen.getByRole("button", { name: "Tudo" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "xadrez.zip" })).toBeInTheDocument();
		const row = screen.getByText("Bruno").closest("label") as HTMLElement;
		expect(within(row).getByText("sem documento")).toBeInTheDocument();
	});
});
