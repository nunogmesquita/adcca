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

	it("changes under the mouse only the view that is not open", () => {
		render(<Harness />);

		const look = (name: string) => screen.getByRole("radio", { name }).nextElementSibling;
		expect(look("Fotos")).toHaveClass("hover:text-on-surface");
		expect(look("Lista")).toHaveClass("bg-navy-fill");
		expect(look("Lista")?.className).not.toContain("hover:");
	});

	it("switches the view when another option is chosen", async () => {
		render(<Harness />);

		await userEvent.click(screen.getByRole("radio", { name: "Fotos" }));

		expect(screen.getByRole("radio", { name: "Fotos" })).toBeChecked();
		expect(screen.getByRole("status")).toHaveTextContent("photos");
	});
});
