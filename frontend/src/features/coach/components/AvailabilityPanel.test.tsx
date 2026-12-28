import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PanelBaseProvider } from "@/contexts/ReadOnlyContext";
import { AvailabilityPanel } from "./AvailabilityPanel";

const api = vi.hoisted(() => ({ fetchAvailability: vi.fn(), saveInjured: vi.fn() }));
vi.mock("@/api/coachPhysical", () => api);

const free = {
	allSeasons: true,
	canEdit: true,
	injury: null,
	attendance: { sessions: 4, attended: 3, percent: 75 },
};
const hurt = { ...free, injury: { startedOn: "2026-12-28", note: "Joelho" } };

function show(base: "/admin" | "/treinador" = "/treinador") {
	return render(
		<PanelBaseProvider base={base}>
			<AvailabilityPanel athleteId="a1" />
		</PanelBaseProvider>,
	);
}

afterEach(() => {
	cleanup();
	vi.resetAllMocks();
});

describe("AvailabilityPanel", () => {
	it("saves the injury with its note, and offers nothing to save before or after", async () => {
		api.fetchAvailability.mockResolvedValue(free);
		api.saveInjured.mockResolvedValue(hurt);
		show();
		const box = await screen.findByRole("checkbox", { name: "Lesionado" });
		expect(screen.queryByRole("button", { name: "Guardar" })).toBeNull();
		await userEvent.click(box);
		await userEvent.type(screen.getByLabelText("Nota (opcional)"), "Joelho");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
		expect(api.saveInjured).toHaveBeenCalledWith("a1", { injured: true, note: "Joelho" });
		expect(await screen.findByText("Desde 28/12/2026")).toBeInTheDocument();
		expect(screen.getByRole("status")).toHaveTextContent("Guardado.");
		expect(screen.queryByRole("button", { name: "Guardar" })).toBeNull();
	});

	it("keeps what was typed, and says why, when it can't be saved", async () => {
		api.fetchAvailability.mockResolvedValue(hurt);
		api.saveInjured.mockRejectedValue(new Error("Sem ligação"));
		show();
		await userEvent.click(await screen.findByRole("checkbox", { name: "Lesionado" }));
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
		expect(screen.getByRole("checkbox", { name: "Lesionado" })).not.toBeChecked();
	});

	it("only shows it to the admin, and to a coach of another team", async () => {
		api.fetchAvailability.mockResolvedValue(hurt);
		show("/admin");
		expect(await screen.findByText("Joelho")).toBeInTheDocument();
		expect(screen.queryByRole("checkbox")).toBeNull();
		cleanup();
		api.fetchAvailability.mockResolvedValue({ ...hurt, canEdit: false });
		show();
		expect(await screen.findByText("Joelho")).toBeInTheDocument();
		expect(screen.queryByRole("checkbox")).toBeNull();
	});

	it("shows nothing to who may not see the athlete's history", async () => {
		api.fetchAvailability.mockRejectedValue(new Error("Sem acesso"));
		const { container } = show();
		await vi.waitFor(() => expect(api.fetchAvailability).toHaveBeenCalled());
		expect(container).toBeEmptyDOMElement();
	});
});
