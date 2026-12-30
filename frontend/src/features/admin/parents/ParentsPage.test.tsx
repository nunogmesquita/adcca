import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { deleteParent, fetchParents } from "@/api/parents";
import { ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { ParentsPage } from "./ParentsPage";

// Data the screen loads on the side, not what these tests are about: it fails as it would offline.
vi.mock("@/api/coachFamily", async (original) => ({
	...(await original<typeof import("@/api/coachFamily")>()),
	fetchGuardianCoaches: vi.fn().mockRejectedValue(new Error("not under test")),
}));

const mockNavigate = vi.fn();

vi.mock("react-router", async (importOriginal) => ({
	...(await importOriginal<typeof import("react-router")>()),
	useNavigate: () => mockNavigate,
	useSearchParams: () => [new URLSearchParams(), vi.fn()],
}));

vi.mock("@/api/parents", () => ({
	deleteParent: vi.fn(),
	fetchParents: vi.fn().mockResolvedValue([
		{
			id: "par-1",
			name: "Ana Ferreira",
			email: "ana@email.com",
			phone: "912345678",
			nif: null,
			relation: "MAE",
			whatsAppConsent: true,
			athleteCount: 1,
			athleteNames: ["Tomás Ferreira"],
			totalMonthlyFee: null,
			deletedAt: null,
		},
	]),
	fetchParentById: vi.fn(),
}));

vi.mock("@/api/seasons", () => ({
	fetchSeasons: vi.fn().mockResolvedValue([
		{ id: "s-1", name: "2026/2027", active: true },
		{ id: "s-2", name: "2025/2026", active: false },
	]),
}));

const mockedFetchParents = vi.mocked(fetchParents);

describe("ParentsPage", () => {
	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
	});

	it("renders parents for the active season by default", async () => {
		render(<ParentsPage />, { wrapper: MemoryRouter });

		await waitFor(() => {
			expect(screen.getByText("Ana Ferreira")).toBeInTheDocument();
		});

		const seasonSelect = screen.getByLabelText("Selecionar época") as HTMLSelectElement;
		expect(seasonSelect.value).toBe("2026/2027");
		// Active season forwarded to the API (not deleted, with season name).
		expect(mockedFetchParents).toHaveBeenCalledWith(false, "2026/2027");
	});

	it("shows a coach neither how many children an EE has nor what they pay", async () => {
		render(
			<ReadOnlyProvider readOnly>
				<ParentsPage />
			</ReadOnlyProvider>,
			{ wrapper: MemoryRouter },
		);
		await screen.findByText("Ana Ferreira");

		expect(screen.getByRole("columnheader", { name: /Nomes dos atletas/ })).toBeInTheDocument();
		expect(screen.queryByRole("columnheader", { name: /^Atletas/ })).not.toBeInTheDocument();
		expect(screen.queryByRole("columnheader", { name: /Mensalidade/ })).not.toBeInTheDocument();
	});

	it("lists the EEs known only from the summer camps on their own", async () => {
		render(<ParentsPage />, { wrapper: MemoryRouter });
		await screen.findByText("Ana Ferreira");

		await userEvent.click(screen.getAllByRole("button", { name: "Outras atividades" })[0]!);

		await waitFor(() => expect(mockedFetchParents).toHaveBeenCalledWith(false, "2026/2027", true));
		expect(screen.getAllByRole("button", { name: "Mostrar EE do clube" }).length).toBeGreaterThan(
			0,
		);
	});

	it("archives the selected parents and reports the ones that could not be archived", async () => {
		vi.mocked(deleteParent).mockRejectedValue(new Error("Tem atletas associados"));
		render(<ParentsPage />, { wrapper: MemoryRouter });
		await screen.findByText("Ana Ferreira");

		await userEvent.click(screen.getAllByRole("checkbox")[1] as HTMLElement);
		await userEvent.click(screen.getByRole("button", { name: /Arquivar selecionados/ }));
		const confirm = await screen.findByRole("dialog");
		await userEvent.click(within(confirm).getByRole("button", { name: "Arquivar" }));

		expect(deleteParent).toHaveBeenCalledWith("par-1");
		expect(await screen.findByText(/Tem atletas associados/)).toBeInTheDocument();
	});
});
