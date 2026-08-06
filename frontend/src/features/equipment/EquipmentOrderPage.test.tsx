import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EquipmentOrderPage } from "./EquipmentOrderPage";

vi.mock("@/api/equipment", () => ({
	fetchEquipmentItemsForAthlete: vi.fn().mockResolvedValue({ kits: {}, kitPrices: {}, extras: [] }),
	submitEquipmentOrder: vi.fn().mockResolvedValue({}),
}));

describe("EquipmentOrderPage - persistence", () => {
	beforeEach(() => {
		localStorage.clear();
		vi.useFakeTimers();
	});

	afterEach(() => {
		cleanup();
		vi.useRealTimers();
	});

	it("renders at search step when no persisted data and no URL param", () => {
		render(
			<MemoryRouter initialEntries={["/inscricoes/equipamentos"]}>
				<Routes>
					<Route path="/inscricoes/equipamentos" element={<EquipmentOrderPage />} />
				</Routes>
			</MemoryRouter>,
		);

		// Search step shows athlete search combobox
		expect(screen.getByRole("combobox")).toBeInTheDocument();
	});

	it("does not restore step from localStorage on fresh mount", () => {
		const stored = {
			step: "info",
			athleteId: "abc-123",
			athleteName: "João Silva",
			selections: [],
		};
		localStorage.setItem("enrollment:equipment", JSON.stringify(stored));

		render(
			<MemoryRouter initialEntries={["/inscricoes/equipamentos"]}>
				<Routes>
					<Route path="/inscricoes/equipamentos" element={<EquipmentOrderPage />} />
				</Routes>
			</MemoryRouter>,
		);

		// Should show the first step (search), not the persisted info step
		expect(screen.getByRole("combobox")).toBeInTheDocument();
	});

	it("does not restore when URL has athleteId param", () => {
		const stored = {
			step: "summary",
			athleteId: "old-id",
			athleteName: "Old Name",
			selections: [{ itemId: "x", quantity: 2, size: "M" }],
		};
		localStorage.setItem("enrollment:equipment", JSON.stringify(stored));

		render(
			<MemoryRouter initialEntries={["/inscricoes/equipamentos/new-id"]}>
				<Routes>
					<Route path="/inscricoes/equipamentos/:athleteId" element={<EquipmentOrderPage />} />
				</Routes>
			</MemoryRouter>,
		);

		// URL takes precedence → info step (after items load)
		expect(screen.getByText("Informação importante")).toBeInTheDocument();
	});
});
