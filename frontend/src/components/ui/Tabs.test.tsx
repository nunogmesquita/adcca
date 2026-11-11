import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { Tabs } from "./Tabs";

afterEach(cleanup);

const TABS = [
	{ id: "a", label: "Futsal", count: 5 },
	{ id: "b", label: "Voleibol", count: 3 },
	{ id: "c", label: "Xadrez" },
] as const;

function Harness() {
	const [value, setValue] = useState<"a" | "b" | "c">("a");
	return (
		<Tabs tabs={TABS} value={value} onChange={setValue} label="Modalidades" idPrefix="t">
			<p>conteúdo {value}</p>
		</Tabs>
	);
}

describe("Tabs", () => {
	it("selects a tab on click and shows its content", () => {
		render(<Harness />);

		fireEvent.click(screen.getByRole("tab", { name: /Voleibol/ }));

		expect(screen.getByRole("tab", { name: /Voleibol/ })).toHaveAttribute("aria-selected", "true");
		expect(screen.getByRole("tabpanel")).toHaveTextContent("conteúdo b");
	});

	it("moves with the arrow keys, wrapping at the ends", () => {
		render(<Harness />);

		fireEvent.keyDown(screen.getByRole("tab", { name: /Futsal/ }), { key: "ArrowLeft" });

		expect(screen.getByRole("tab", { name: "Xadrez" })).toHaveAttribute("aria-selected", "true");
		expect(screen.getByRole("tab", { name: "Xadrez" })).toHaveFocus();
	});

	it("puts only the selected tab in the tab order", () => {
		render(<Harness />);

		expect(screen.getByRole("tab", { name: /Futsal/ })).toHaveAttribute("tabindex", "0");
		expect(screen.getByRole("tab", { name: /Voleibol/ })).toHaveAttribute("tabindex", "-1");
	});
});
