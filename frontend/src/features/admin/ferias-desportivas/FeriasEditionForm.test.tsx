import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FeriasEditionForm } from "./FeriasEditionForm";

const api = vi.hoisted(() => ({
	createFeriasEdition: vi.fn(),
	deleteFeriasEdition: vi.fn(),
	fetchAdminFeriasEdition: vi.fn(),
	updateFeriasEdition: vi.fn(),
}));

vi.mock("@/api/adminFeriasDesportivas", () => api);

const DRAFT_KEY = "adcca:ferias-edition-draft";

const draft = {
	type: "SUMMER",
	season: "2026/2027",
	startDate: "2027-07-05",
	endDate: "2027-07-09",
	maxCapacity: "30",
	waitlistEnabled: false,
	observations: "",
	pricePerDayAthlete: "12",
	pricePerDayNonAthlete: "15",
	pricePerWeekAthlete: "",
	pricePerWeekNonAthlete: "",
	pricePerEditionAthlete: "",
	pricePerEditionNonAthlete: "",
	dailyPrograms: {},
};

function renderForm() {
	return render(
		<MemoryRouter initialEntries={["/admin/ferias-desportivas/nova"]}>
			<Routes>
				<Route path="/admin/ferias-desportivas/nova" element={<FeriasEditionForm />} />
				<Route path="/admin/ferias-desportivas" element={<p>Lista</p>} />
			</Routes>
		</MemoryRouter>,
	);
}

describe("FeriasEditionForm draft", () => {
	beforeEach(() => {
		sessionStorage.clear();
		vi.clearAllMocks();
	});
	afterEach(cleanup);

	it("restores a saved draft and says so", async () => {
		sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
		renderForm();

		expect(await screen.findByText(/Recuperámos o rascunho/)).toBeTruthy();
		expect((screen.getByLabelText(/Capacidade máxima/) as HTMLInputElement).value).toBe("30");
		expect((screen.getByLabelText(/Preço por dia \(atleta\)/) as HTMLInputElement).value).toBe(
			"12",
		);
	});

	it("does not announce a draft when nothing was typed", async () => {
		sessionStorage.setItem(
			DRAFT_KEY,
			JSON.stringify({
				...draft,
				startDate: "",
				endDate: "",
				maxCapacity: "",
				pricePerDayAthlete: "",
			}),
		);
		renderForm();

		await screen.findByLabelText(/Capacidade máxima/);
		expect(screen.queryByText(/Recuperámos o rascunho/)).toBeNull();
	});

	it("keeps the draft when the save fails and drops it once saved", async () => {
		sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
		api.createFeriasEdition.mockRejectedValueOnce(new Error("Falhou"));
		renderForm();
		await screen.findByText(/Recuperámos o rascunho/);

		await userEvent.click(screen.getByRole("button", { name: /Criar/ }));
		expect(await screen.findByText("Falhou")).toBeTruthy();
		expect(sessionStorage.getItem(DRAFT_KEY)).not.toBeNull();

		api.createFeriasEdition.mockResolvedValueOnce({});
		await userEvent.click(screen.getByRole("button", { name: /Criar/ }));
		await waitFor(() => expect(screen.getByText("Lista")).toBeTruthy());
		expect(sessionStorage.getItem(DRAFT_KEY)).toBeNull();
	});
});
