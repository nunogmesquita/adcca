import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { ViewToggle } from "./ViewToggle";

afterEach(() => {
	cleanup();
});

const OPTIONS = [
	{ value: "table", label: "Lista", icon: "view_list" },
	{ value: "photos", label: "Fotos", icon: "grid_view" },
] as const;

function Harness() {
	const [view, setView] = useState<"table" | "photos">("table");
	return (
		<>
			<ViewToggle legend="Vista" name="view" options={OPTIONS} value={view} onChange={setView} />
			<output>{view}</output>
		</>
	);
}

describe("ViewToggle", () => {
	it("is a labelled group with one radio per view", () => {
		render(<Harness />);

		expect(screen.getByRole("group", { name: "Vista" })).toBeInTheDocument();
		expect(screen.getByRole("radio", { name: "Lista" })).toBeChecked();
		expect(screen.getByRole("radio", { name: "Fotos" })).not.toBeChecked();
	});

	it("switches the view when another option is chosen", async () => {
		render(<Harness />);

		await userEvent.click(screen.getByRole("radio", { name: "Fotos" }));

		expect(screen.getByRole("radio", { name: "Fotos" })).toBeChecked();
		expect(screen.getByRole("status")).toHaveTextContent("photos");
	});
});
