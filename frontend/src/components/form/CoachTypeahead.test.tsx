import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CoachTypeahead } from "./CoachTypeahead";

const rui = { id: "c1", name: "Rui Sá", fullName: "Rui Costa Sá", email: "rui@x.pt", active: true };
const old = { id: "c2", name: "Rui Paz", fullName: "Rui Paz", email: null, active: false };

vi.mock("@/api/coaches", () => ({ fetchCoaches: vi.fn(async () => [rui, old]) }));

afterEach(cleanup);

describe("CoachTypeahead", () => {
	it("finds active coaches by their full name", async () => {
		const onSelect = vi.fn();
		render(<CoachTypeahead onSelect={onSelect} />);

		await userEvent.type(screen.getByRole("combobox"), "costa");
		await userEvent.click(await screen.findByText("Rui Sá"));

		expect(onSelect).toHaveBeenCalledWith(rui);
	});

	it("ignores accents", async () => {
		render(<CoachTypeahead onSelect={vi.fn()} />);

		await userEvent.type(screen.getByRole("combobox"), "costa sa");

		expect(await screen.findByText("Rui Sá")).toBeInTheDocument();
	});

	it("leaves inactive coaches out", async () => {
		render(<CoachTypeahead onSelect={vi.fn()} />);

		await userEvent.type(screen.getByRole("combobox"), "paz");

		expect(await screen.findByText("Nenhum treinador encontrado")).toBeInTheDocument();
	});
});
