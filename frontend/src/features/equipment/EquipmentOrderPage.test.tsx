import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EquipmentOrderPage } from "./EquipmentOrderPage";

vi.mock("@/api/equipment", () => ({
	fetchEquipmentItemsForAthlete: vi.fn().mockResolvedValue({ kits: [], extras: [] }),
	submitEquipmentOrder: vi.fn().mockResolvedValue({}),
}));

describe("EquipmentOrderPage - OTP gating", () => {
	afterEach(cleanup);

	it("renders the email verification gate without an athlete in the URL", () => {
		render(
			<MemoryRouter initialEntries={["/inscricoes/equipamentos"]}>
				<Routes>
					<Route path="/inscricoes/equipamentos" element={<EquipmentOrderPage />} />
				</Routes>
			</MemoryRouter>,
		);

		// Verification step shows the email input; the athlete search combobox is gone.
		expect(screen.getByText("Confirme o seu email")).toBeInTheDocument();
		expect(screen.getByLabelText("Email")).toBeInTheDocument();
		expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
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
		expect(screen.getByText("Confirme o seu email")).toBeInTheDocument();
		expect(screen.queryByText("Informação importante")).not.toBeInTheDocument();
	});
});
