import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PanelBaseProvider, ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { SeasonPaperwork } from "./SeasonPaperwork";

const api = vi.hoisted(() => ({
	fetchPhysicalReport: vi.fn(),
	fetchEmd: vi.fn(),
	saveEmd: vi.fn(),
	fetchModelo2: vi.fn(),
	saveModelo2: vi.fn(),
}));
vi.mock("@/api/coachPhysical", async (original) => ({
	...(await original<typeof import("@/api/coachPhysical")>()),
	...api,
}));

function show(base: "/admin" | "/treinador", readOnly: boolean) {
	api.fetchEmd.mockResolvedValue({ applies: true, status: "TODO" });
	api.fetchModelo2.mockResolvedValue({ applies: true, status: "PENDING" });
	render(
		<PanelBaseProvider base={base}>
			<ReadOnlyProvider readOnly={readOnly}>
				<SeasonPaperwork athleteId="a1" />
			</ReadOnlyProvider>
		</PanelBaseProvider>,
	);
}

describe("SeasonPaperwork", () => {
	afterEach(cleanup);

	it("lets the admin change the EMD and the Modelo 2", async () => {
		show("/admin", false);
		expect(await screen.findByRole("radio", { name: "Feito" })).toBeTruthy();
		expect(await screen.findByRole("radio", { name: "Entregue" })).toBeTruthy();
		expect(api.fetchPhysicalReport).not.toHaveBeenCalled();
	});

	it("lets a coach of the athlete change them on the read-only record", async () => {
		api.fetchPhysicalReport.mockResolvedValue({ allSeasons: true, canEdit: true });
		show("/treinador", true);
		expect(await screen.findByRole("radio", { name: "Feito" })).toBeTruthy();
	});

	it("only shows them to a coach who may see but not change them", async () => {
		api.fetchPhysicalReport.mockResolvedValue({ allSeasons: true, canEdit: false });
		show("/treinador", true);
		expect(await screen.findByRole("region", { name: "Exame médico-desportivo" })).toBeTruthy();
		expect(screen.queryByRole("radio")).toBeNull();
	});

	it("shows nothing to a coach without the athlete's history", async () => {
		api.fetchPhysicalReport.mockResolvedValue({ allSeasons: false, canEdit: false });
		show("/treinador", true);
		await vi.waitFor(() => expect(api.fetchPhysicalReport).toHaveBeenCalled());
		expect(screen.queryByRole("region")).toBeNull();
		expect(api.fetchEmd).not.toHaveBeenCalled();
	});
});
