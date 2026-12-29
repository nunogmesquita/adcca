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
	uploadFeriasPoster: vi.fn(),
	deleteFeriasPoster: vi.fn(),
	fetchFeriasHolidays: vi.fn(() => Promise.resolve([])),
}));

vi.mock("@/api/adminFeriasDesportivas", () => api);
vi.mock("@/api/seasons", () => ({
	fetchSeasons: () => Promise.resolve([{ id: "s1", name: "2026/2027", active: true }]),
}));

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
		expect((screen.getByLabelText(/Capacidade por dia/) as HTMLInputElement).value).toBe("30");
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

		await screen.findByLabelText(/Capacidade por dia/);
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

	it("uploads the poster to the new edition, and a retry updates it rather than creating another", async () => {
		sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
		api.createFeriasEdition.mockResolvedValue({ id: "ed-1" });
		api.updateFeriasEdition.mockResolvedValue({});
		api.uploadFeriasPoster.mockRejectedValueOnce(new Error("Upload falhou"));
		api.uploadFeriasPoster.mockResolvedValueOnce(undefined);
		const { container } = renderForm();
		await screen.findByText(/Recuperámos o rascunho/);

		const poster = new File(["x"], "cartaz.png", { type: "image/png" });
		const input = container.querySelector('input[type="file"]') as HTMLInputElement;
		await userEvent.upload(input, poster);

		await userEvent.click(screen.getByRole("button", { name: /Criar/ }));
		expect(await screen.findByText("Upload falhou")).toBeTruthy();
		expect(api.uploadFeriasPoster).toHaveBeenCalledWith("ed-1", poster);

		await userEvent.click(screen.getByRole("button", { name: /Criar/ }));
		await waitFor(() => expect(screen.getByText("Lista")).toBeTruthy());
		expect(api.createFeriasEdition).toHaveBeenCalledOnce();
		expect(api.updateFeriasEdition).toHaveBeenCalledWith("ed-1", expect.anything());
		expect(api.uploadFeriasPoster).toHaveBeenCalledTimes(2);
	});

	it("offers the educator discount on its own, without the sibling one", async () => {
		const user = userEvent.setup();
		renderForm();

		await user.click(await screen.findByLabelText("Desconto de filho de educador"));

		expect(screen.getByLabelText("Desconto de filho de educador (%)")).toBeInTheDocument();
		expect(screen.queryByLabelText("Desconto de irmãos (%)")).toBeNull();
	});
});

describe("FeriasEditionForm for a saved edition", () => {
	afterEach(cleanup);

	it("offers to try again when the edition can't be loaded, not an empty form", async () => {
		api.fetchAdminFeriasEdition.mockRejectedValueOnce(new Error("down")).mockResolvedValue({
			...draft,
			id: "ed-1",
			maxCapacity: 30,
			dailyPrograms: [],
			posterUrl: null,
		});
		render(
			<MemoryRouter initialEntries={["/admin/ferias-desportivas/ed-1"]}>
				<Routes>
					<Route path="/admin/ferias-desportivas/:id" element={<FeriasEditionForm />} />
				</Routes>
			</MemoryRouter>,
		);
		await userEvent.click(await screen.findByRole("button", { name: "Tentar de novo" }));

		expect(await screen.findByLabelText(/Capacidade por dia/)).toHaveValue(30);
	});
});
