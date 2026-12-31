import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SeasonPaperwork } from "./SeasonPaperwork";

const api = vi.hoisted(() => ({
	fetchAvailability: vi.fn(),
	fetchEmd: vi.fn(),
	saveEmd: vi.fn(),
	fetchModelo2: vi.fn(),
	saveModelo2: vi.fn(),
}));
vi.mock("@/api/coachPhysical", async (original) => ({
	...(await original<typeof import("@/api/coachPhysical")>()),
	...api,
}));

function show() {
	api.fetchEmd.mockResolvedValue({ applies: true, status: "TODO" });
	api.fetchModelo2.mockResolvedValue({ applies: true, status: "PENDING" });
	render(<SeasonPaperwork athleteId="a1" />);
}

describe("SeasonPaperwork", () => {
	afterEach(cleanup);

	it("lets a coach of the athlete change the EMD and the Modelo 2", async () => {
		api.fetchAvailability.mockResolvedValue({ allSeasons: true, canEdit: true });
		show();
		expect(await screen.findByRole("radio", { name: "Feito" })).toBeTruthy();
		expect(await screen.findByRole("radio", { name: "Entregue" })).toBeTruthy();
	});

	it("only shows them to a coach who may see but not change them", async () => {
		api.fetchAvailability.mockResolvedValue({ allSeasons: true, canEdit: false });
		show();
		expect(await screen.findByRole("region", { name: "Exame médico-desportivo" })).toBeTruthy();
		expect(screen.queryByRole("radio")).toBeNull();
	});

	it("shows nothing to a coach without the athlete's history", async () => {
		api.fetchAvailability.mockResolvedValue({ allSeasons: false, canEdit: false });
		show();
		await vi.waitFor(() => expect(api.fetchAvailability).toHaveBeenCalled());
		expect(screen.queryByRole("region")).toBeNull();
		expect(api.fetchEmd).not.toHaveBeenCalled();
	});
});
