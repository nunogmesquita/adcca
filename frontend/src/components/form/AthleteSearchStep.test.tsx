import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AthleteSearchStep } from "./AthleteSearchStep";

vi.mock("@/api/client", () => ({
	searchAthletes: vi.fn(),
}));

import { searchAthletes } from "@/api/client";

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("AthleteSearchStep", () => {
	it("should render title and input", () => {
		render(<AthleteSearchStep onSelect={vi.fn()} />);
		expect(screen.getByText("Procurar atleta")).toBeInTheDocument();
		expect(screen.getByPlaceholderText("Nome do atleta...")).toBeInTheDocument();
	});

	it("should search and show results on typing 3+ chars", async () => {
		vi.mocked(searchAthletes).mockResolvedValue([
			{ id: "1", name: "Tomás Silva", birthDate: "2015-03-10" },
		]);
		const user = userEvent.setup();
		render(<AthleteSearchStep onSelect={vi.fn()} />);

		await user.type(screen.getByPlaceholderText("Nome do atleta..."), "Tomás");

		await waitFor(() => {
			expect(screen.getByText("Tomás Silva")).toBeInTheDocument();
		});
	});

	it("should call onSelect with athlete data when clicked", async () => {
		vi.mocked(searchAthletes).mockResolvedValue([
			{ id: "1", name: "Tomás", birthDate: "2015-03-10" },
		]);
		const onSelect = vi.fn();
		const user = userEvent.setup();
		render(<AthleteSearchStep onSelect={onSelect} />);

		await user.type(screen.getByPlaceholderText("Nome do atleta..."), "Tomás");
		await waitFor(() => {
			expect(screen.getByText("Tomás")).toBeInTheDocument();
		});
		await user.click(screen.getByText("Tomás"));

		expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: "1", name: "Tomás" }));
	});

	it("should show custom title when provided", () => {
		render(<AthleteSearchStep title="Custom Title" onSelect={vi.fn()} />);
		expect(screen.getByText("Custom Title")).toBeInTheDocument();
	});
});
