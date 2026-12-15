import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Growth } from "@/api/coachPhysical";
import { GrowthPanel } from "./GrowthPanel";

const api = vi.hoisted(() => ({ fetchGrowth: vi.fn() }));
vi.mock("@/api/coachPhysical", () => api);

const growth: Growth = {
	athleteId: "a1",
	heights: [{ date: "2026-09-01", value: 158.4 }],
	weights: [{ date: "2026-09-01", value: 48.2 }],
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
});
afterEach(cleanup);

describe("GrowthPanel", () => {
	it("charts height and weight, with no maturity, estimate or parents' heights", async () => {
		api.fetchGrowth.mockResolvedValue(growth);
		render(<GrowthPanel athleteId="a1" />);
		expect(await screen.findByText("Altura (cm)")).toBeInTheDocument();
		expect(screen.getByText("Peso (kg)")).toBeInTheDocument();
		expect(screen.queryByText(/altura final/)).toBeNull();
		expect(screen.queryByText("Fase de crescimento")).toBeNull();
		expect(screen.queryByText("Alturas dos pais")).toBeNull();
	});

	it("says why it could not load", async () => {
		api.fetchGrowth.mockRejectedValue(new Error("Sem ligação."));
		render(<GrowthPanel athleteId="a1" />);
		expect(await screen.findByText("Sem ligação.")).toBeInTheDocument();
	});
});
