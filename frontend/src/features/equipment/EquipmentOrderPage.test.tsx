import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EquipmentOrderPage } from "./EquipmentOrderPage";

vi.mock("@/api/equipment", () => ({
	fetchEquipmentItemsForAthlete: vi.fn().mockResolvedValue({ kits: {}, kitPrices: {}, extras: [] }),
	submitEquipmentOrder: vi.fn().mockResolvedValue({}),
}));

describe("EquipmentOrderPage - OTP gating", () => {
	beforeEach(() => {
		sessionStorage.clear();
		sessionStorage.clear();
		vi.useFakeTimers();
	});

	afterEach(() => {
		cleanup();
		vi.useRealTimers();
	});

	it("renders the email verification gate when no persisted data and no URL param", () => {
		render(
			<MemoryRouter initialEntries={["/inscricoes/equipamentos"]}>
				<Routes>
					<Route path="/inscricoes/equipamentos" element={<EquipmentOrderPage />} />
				</Routes>
			</MemoryRouter>,
		);

		// Verification step shows the email input; the athlete search combobox is gone.
		expect(screen.getByText("Verifique o seu email")).toBeInTheDocument();
		expect(screen.getByLabelText("Email")).toBeInTheDocument();
		expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
	});

	it("does not restore a persisted order step before verification", () => {
		const stored = {
			step: "info",
			athleteId: "abc-123",
			athleteName: "João Silva",
			selections: [],
		};
		sessionStorage.setItem("enrollment:equipment", JSON.stringify(stored));

		render(
			<MemoryRouter initialEntries={["/inscricoes/equipamentos"]}>
				<Routes>
					<Route path="/inscricoes/equipamentos" element={<EquipmentOrderPage />} />
				</Routes>
			</MemoryRouter>,
		);

		// Must still start at the verification gate, never the persisted info step.
		expect(screen.getByText("Verifique o seu email")).toBeInTheDocument();
		expect(screen.queryByText("Informação importante")).not.toBeInTheDocument();
	});

	it("still requires verification even when the URL carries an athleteId", () => {
		render(
			<MemoryRouter initialEntries={["/inscricoes/equipamentos/new-id"]}>
				<Routes>
					<Route path="/inscricoes/equipamentos/:athleteId" element={<EquipmentOrderPage />} />
				</Routes>
			</MemoryRouter>,
		);

		// Deep links do not bypass the gate; ownership is enforced after the parent verifies.
		expect(screen.getByText("Verifique o seu email")).toBeInTheDocument();
		expect(screen.queryByText("Informação importante")).not.toBeInTheDocument();
	});
});
