import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CoachTypeahead } from "./CoachTypeahead";

const rui = { id: "c1", name: "Rui Sá", fullName: "Rui Costa Sá", email: "rui@x.pt", active: true };
const old = { id: "c2", name: "Rui Paz", fullName: "Rui Paz", email: null, active: false };

const api = vi.hoisted(() => ({ fetchCoaches: vi.fn() }));
vi.mock("@/api/coaches", () => api);

beforeEach(() => {
	api.fetchCoaches.mockReset().mockResolvedValue([rui, old]);
});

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

	it("asks for the list once, and again only after a failure", async () => {
		api.fetchCoaches.mockRejectedValueOnce(new Error("HTTP 500"));
		render(<CoachTypeahead onSelect={vi.fn()} />);
		const box = screen.getByRole("combobox");
		await userEvent.type(box, "ru");
		await waitFor(() => expect(api.fetchCoaches).toHaveBeenCalledTimes(1));

		await userEvent.type(box, "i");
		expect(await screen.findByText("Rui Sá")).toBeInTheDocument();
		await userEvent.type(box, "x");
		expect(await screen.findByText("Nenhum treinador encontrado")).toBeInTheDocument();

		expect(api.fetchCoaches).toHaveBeenCalledTimes(2);
	});
});
