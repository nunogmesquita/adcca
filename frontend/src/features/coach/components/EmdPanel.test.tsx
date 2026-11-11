import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EmdPanel } from "./EmdPanel";

const api = vi.hoisted(() => ({ fetchEmd: vi.fn(), saveEmd: vi.fn() }));
vi.mock("@/api/coachPhysical", () => api);

const missing = { applies: true, expiresOn: null, fit: null, status: "MISSING" };

beforeEach(() => {
	api.fetchEmd.mockReset();
	api.saveEmd.mockReset();
});
afterEach(cleanup);

describe("EmdPanel", () => {
	it("shows nothing for sports that don't ask for one", async () => {
		api.fetchEmd.mockResolvedValue({ ...missing, applies: false });
		const { container } = render(<EmdPanel athleteId="a1" canEdit />);
		await waitFor(() => expect(api.fetchEmd).toHaveBeenCalled());
		expect(container).toBeEmptyDOMElement();
	});

	it("warns and saves the expiry and the verdict", async () => {
		api.fetchEmd.mockResolvedValue(missing);
		api.saveEmd.mockResolvedValue({
			...missing,
			expiresOn: "2027-01-01",
			fit: true,
			status: "VALID",
		});
		render(<EmdPanel athleteId="a1" canEdit />);
		expect(await screen.findByText("EMD em falta")).toBeInTheDocument();
		fireEvent.change(screen.getByLabelText("Validade"), { target: { value: "2027-01-01" } });
		fireEvent.click(screen.getByRole("button", { name: "Guardar EMD" }));
		await waitFor(() =>
			expect(api.saveEmd).toHaveBeenCalledWith("a1", { expiresOn: "2027-01-01", fit: true }),
		);
		expect(await screen.findByText("EMD válido")).toBeInTheDocument();
	});

	it("needs a date", async () => {
		api.fetchEmd.mockResolvedValue(missing);
		render(<EmdPanel athleteId="a1" canEdit />);
		fireEvent.click(await screen.findByRole("button", { name: "Guardar EMD" }));
		expect(await screen.findByText("Indique a validade do exame.")).toBeInTheDocument();
		expect(api.saveEmd).not.toHaveBeenCalled();
	});

	it("only reads for those who don't write", async () => {
		api.fetchEmd.mockResolvedValue({
			applies: true,
			expiresOn: "2026-12-01",
			fit: true,
			status: "EXPIRING",
		});
		render(<EmdPanel athleteId="a1" canEdit={false} />);
		expect(await screen.findByText("EMD a caducar")).toBeInTheDocument();
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});
});
