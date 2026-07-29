import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StepAthleteSearch } from "./StepAthleteSearch";

afterEach(() => {
	cleanup();
});

describe("StepAthleteSearch", () => {
	it("should render title and search input", () => {
		render(<StepAthleteSearch onSelect={vi.fn()} searchAthletes={vi.fn()} />);
		expect(screen.getByText("Procurar atleta")).toBeInTheDocument();
		expect(screen.getByPlaceholderText("Nome do atleta...")).toBeInTheDocument();
	});

	it("should disable search button when query too short", () => {
		render(<StepAthleteSearch onSelect={vi.fn()} searchAthletes={vi.fn()} />);
		expect(screen.getByText("Procurar")).toBeDisabled();
	});

	it("should call searchAthletes and show results", async () => {
		const searchFn = vi
			.fn()
			.mockResolvedValue([{ id: "1", name: "Tomás Silva", birthDate: "2015-03-10" }]);
		const user = userEvent.setup();
		render(<StepAthleteSearch onSelect={vi.fn()} searchAthletes={searchFn} />);

		await user.type(screen.getByPlaceholderText("Nome do atleta..."), "Tomás");
		await user.click(screen.getByText("Procurar"));

		await waitFor(() => {
			expect(screen.getByText("Tomás Silva")).toBeInTheDocument();
		});
		expect(searchFn).toHaveBeenCalledWith("Tomás");
	});

	it("should call onSelect when selecting an athlete", async () => {
		const onSelect = vi.fn();
		const searchFn = vi
			.fn()
			.mockResolvedValue([{ id: "1", name: "Tomás", birthDate: "2015-03-10" }]);
		const user = userEvent.setup();
		render(<StepAthleteSearch onSelect={onSelect} searchAthletes={searchFn} />);

		await user.type(screen.getByPlaceholderText("Nome do atleta..."), "Tomás");
		await user.click(screen.getByText("Procurar"));

		await waitFor(() => {
			expect(screen.getByText("Selecionar")).toBeInTheDocument();
		});
		await user.click(screen.getByText("Selecionar"));
		expect(onSelect).toHaveBeenCalledWith({ id: "1", name: "Tomás", birthDate: "2015-03-10" });
	});

	it("should show no results message", async () => {
		const searchFn = vi.fn().mockResolvedValue([]);
		const user = userEvent.setup();
		render(<StepAthleteSearch onSelect={vi.fn()} searchAthletes={searchFn} />);

		await user.type(screen.getByPlaceholderText("Nome do atleta..."), "XYZ");
		await user.click(screen.getByText("Procurar"));

		await waitFor(() => {
			expect(screen.getByText("Nenhum atleta encontrado")).toBeInTheDocument();
		});
	});
});
