import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EmdPanel } from "./EmdPanel";

const api = vi.hoisted(() => ({
	fetchEmd: vi.fn(),
	saveEmd: vi.fn(),
	EMD_STATUSES: ["TODO", "UNSIGNED", "DONE"],
}));
vi.mock("@/api/coachPhysical", () => api);

const todo = { applies: true, status: "TODO", season: "2026/2027" };

beforeEach(() => {
	api.fetchEmd.mockReset();
	api.saveEmd.mockReset();
});
afterEach(cleanup);

describe("EmdPanel", () => {
	it("shows nothing for sports that don't ask for one", async () => {
		api.fetchEmd.mockResolvedValue({ ...todo, applies: false });
		const { container } = render(<EmdPanel athleteId="a1" canEdit />);
		await waitFor(() => expect(api.fetchEmd).toHaveBeenCalled());
		expect(container).toBeEmptyDOMElement();
	});

	it("warns, and saves a state as soon as it is picked", async () => {
		api.fetchEmd.mockResolvedValue(todo);
		api.saveEmd.mockResolvedValue({ ...todo, status: "UNSIGNED" });
		render(<EmdPanel athleteId="a1" canEdit />);
		expect(await screen.findByText("EMD em falta")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("radio", { name: "Feito, falta assinatura" }));
		expect(api.saveEmd).toHaveBeenCalledWith("a1", { status: "UNSIGNED" });
		expect(await screen.findByText("EMD sem assinatura")).toBeInTheDocument();
		expect(screen.getByText("EMD guardado.")).toBeInTheDocument();
	});

	it("goes back to what it was when saving fails", async () => {
		api.fetchEmd.mockResolvedValue(todo);
		api.saveEmd.mockRejectedValue(new Error("Sem ligação"));
		render(<EmdPanel athleteId="a1" canEdit />);
		await userEvent.click(await screen.findByRole("radio", { name: "Feito" }));
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
		expect(screen.getByText("EMD em falta")).toBeInTheDocument();
	});

	it("only reads for those who don't write", async () => {
		api.fetchEmd.mockResolvedValue({ ...todo, status: "DONE" });
		render(<EmdPanel athleteId="a1" canEdit={false} />);
		expect(await screen.findByText("EMD feito")).toBeInTheDocument();
		expect(screen.queryByRole("radio")).not.toBeInTheDocument();
	});
});
