import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { ChipGroup } from "./ChipGroup";

afterEach(() => {
	cleanup();
});

const YEARS = [
	{ value: "2018", label: "2018" },
	{ value: "2017", label: "2017" },
	{ value: "2016", label: "2016" },
];

function Harness() {
	const [year, setYear] = useState<string | null>(null);
	return (
		<>
			<ChipGroup
				legend="Ano de nascimento"
				name="year"
				options={YEARS}
				value={year}
				onChange={setYear}
			/>
			<output>{year ?? "none"}</output>
		</>
	);
}

describe("ChipGroup", () => {
	it("is a labelled group of radio options", () => {
		render(<Harness />);

		expect(screen.getByRole("group", { name: "Ano de nascimento" })).toBeInTheDocument();
		expect(screen.getAllByRole("radio")).toHaveLength(3);
	});

	it("selects by click and moves the selection with arrow keys", async () => {
		const user = userEvent.setup();
		render(<Harness />);

		await user.click(screen.getByText("2017"));
		expect(screen.getByRole("radio", { name: "2017" })).toBeChecked();
		expect(screen.getByRole("status")).toHaveTextContent("2017");

		await user.keyboard("{ArrowRight}");
		expect(screen.getByRole("radio", { name: "2016" })).toBeChecked();
		expect(screen.getByRole("status")).toHaveTextContent("2016");
	});
});
