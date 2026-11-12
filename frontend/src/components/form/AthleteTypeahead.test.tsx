import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AthleteTypeahead } from "./AthleteTypeahead";

const tomas = { id: "a1", name: "Tomás Silva", birthDate: "2015-05-10" };
const rita = { id: "a2", name: "Rita Silva", birthDate: "2014-03-02" };

vi.mock("@/api/athletes", () => ({ searchAthletesAdmin: vi.fn(async () => [tomas, rita]) }));

afterEach(cleanup);

describe("AthleteTypeahead", () => {
	it("finds athletes by name and hands back the one chosen", async () => {
		const onSelect = vi.fn();
		render(<AthleteTypeahead onSelect={onSelect} />);

		await userEvent.type(screen.getByRole("combobox"), "silva");
		await userEvent.click(await screen.findByText("Tomás Silva"));

		expect(onSelect).toHaveBeenCalledWith(tomas);
	});

	it("leaves out the athletes to exclude", async () => {
		render(<AthleteTypeahead onSelect={vi.fn()} excludeIds={["a1"]} />);

		await userEvent.type(screen.getByRole("combobox"), "silva");

		expect(await screen.findByText("Rita Silva")).toBeInTheDocument();
		expect(screen.queryByText("Tomás Silva")).not.toBeInTheDocument();
	});

	it("shows the chosen athlete with a way to change it", async () => {
		const onClear = vi.fn();
		render(<AthleteTypeahead onSelect={vi.fn()} value={tomas} onClear={onClear} />);

		expect(screen.getByText("Tomás Silva")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Alterar" }));

		expect(onClear).toHaveBeenCalled();
	});
});
