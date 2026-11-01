import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Growth } from "@/api/coachPhysical";
import { GrowthPanel } from "./GrowthPanel";

const api = vi.hoisted(() => ({ fetchGrowth: vi.fn(), saveParentHeights: vi.fn() }));
vi.mock("@/api/coachPhysical", () => api);

const growth: Growth = {
	athleteId: "a1",
	consent: true,
	parentHeightsConsent: true,
	heights: [{ date: "2026-09-01", value: 158.4 }],
	weights: [{ date: "2026-09-01", value: 48.2 }],
	fatherHeight: null,
	motherHeight: null,
	maturity: {
		status: "NO_PARENT_HEIGHTS",
		percentOfAdultHeight: null,
		predictedAdultHeight: null,
		growthPhase: false,
	},
};

const estimated: Growth = {
	...growth,
	fatherHeight: 178,
	motherHeight: 164.5,
	maturity: {
		status: "ESTIMATED",
		percentOfAdultHeight: 90.2,
		predictedAdultHeight: 176,
		growthPhase: true,
	},
};

beforeEach(() => {
	api.fetchGrowth.mockReset();
	api.saveParentHeights.mockReset();
});
afterEach(cleanup);

describe("GrowthPanel", () => {
	it("shows nothing without the guardian's declaration", async () => {
		api.fetchGrowth.mockResolvedValue({ ...growth, consent: false, maturity: null });
		const { container } = render(<GrowthPanel athleteId="a1" canEdit />);
		await waitFor(() => expect(container).toBeEmptyDOMElement());
	});

	it("shows the estimate with its limits", async () => {
		api.fetchGrowth.mockResolvedValue(estimated);
		render(<GrowthPanel athleteId="a1" canEdit />);
		expect(await screen.findByText("90% da altura final. Fase de crescimento")).toBeInTheDocument();
		expect(screen.getByText("Altura final estimada: 176 cm")).toBeInTheDocument();
		expect(screen.getByText(/não para selecionar jogadores/)).toBeInTheDocument();
		expect(screen.getByLabelText("Altura da mãe (cm)")).toHaveValue("164,5");
	});

	it("saves the parents' heights, comma or point", async () => {
		api.fetchGrowth.mockResolvedValue(growth);
		api.saveParentHeights.mockResolvedValue(estimated);
		render(<GrowthPanel athleteId="a1" canEdit />);
		fireEvent.change(await screen.findByLabelText("Altura do pai (cm)"), {
			target: { value: "178" },
		});
		fireEvent.change(screen.getByLabelText("Altura da mãe (cm)"), { target: { value: "164,5" } });
		fireEvent.click(screen.getByRole("button", { name: "Guardar alturas" }));
		await waitFor(() =>
			expect(api.saveParentHeights).toHaveBeenCalledWith("a1", {
				fatherHeight: 178,
				motherHeight: 164.5,
			}),
		);
		expect(await screen.findByText("Alturas guardadas.")).toBeInTheDocument();
	});

	it("refuses heights no one has", async () => {
		api.fetchGrowth.mockResolvedValue(growth);
		render(<GrowthPanel athleteId="a1" canEdit />);
		fireEvent.change(await screen.findByLabelText("Altura do pai (cm)"), {
			target: { value: "17,8" },
		});
		fireEvent.click(screen.getByRole("button", { name: "Guardar alturas" }));
		expect(await screen.findByText(/entre 100 e 230 cm/)).toBeInTheDocument();
		expect(api.saveParentHeights).not.toHaveBeenCalled();
	});

	it("offers no form to whoever only reads, or without the parents' consent", async () => {
		api.fetchGrowth.mockResolvedValue({ ...growth, parentHeightsConsent: false });
		render(<GrowthPanel athleteId="a1" canEdit />);
		expect(await screen.findByText(/não autorizou o registo das alturas/)).toBeInTheDocument();
		expect(screen.queryByLabelText("Altura do pai (cm)")).not.toBeInTheDocument();
		cleanup();
		api.fetchGrowth.mockResolvedValue(growth);
		render(<GrowthPanel athleteId="a1" canEdit={false} />);
		await screen.findByText("Crescimento");
		expect(screen.queryByLabelText("Altura do pai (cm)")).not.toBeInTheDocument();
	});
});
