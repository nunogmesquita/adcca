import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CoachesPage } from "./CoachesPage";

const mockNavigate = vi.fn();

vi.mock("react-router-dom", () => ({
	useNavigate: () => mockNavigate,
}));

vi.mock("@/api/admin", () => ({
	createCoach: vi.fn().mockResolvedValue({
		id: "new-coach-id",
		name: "Novo Treinador",
		birthDate: null,
		specialities: [],
		phone: null,
		email: null,
		nif: null,
		cc: null,
	}),
	fetchCoaches: vi.fn().mockResolvedValue([
		{
			id: "cc000001-0000-0000-0000-000000000001",
			name: "Ricardo Pinto",
			birthDate: "1982-05-14",
			specialities: ["Futsal"],
			phone: "912100001",
			email: "ricardo.pinto@adcca.pt",
			nif: "111000001",
			cc: null,
		},
		{
			id: "cc000001-0000-0000-0000-000000000002",
			name: "Filipa Sousa",
			birthDate: "1990-09-22",
			specialities: ["Voleibol"],
			phone: "912100002",
			email: "filipa.sousa@adcca.pt",
			nif: "111000002",
			cc: null,
		},
		{
			id: "cc000001-0000-0000-0000-000000000003",
			name: "Bruno Carvalho",
			birthDate: "1987-03-08",
			specialities: ["Xadrez"],
			phone: "912100003",
			email: "bruno.carvalho@adcca.pt",
			nif: "111000003",
			cc: "11100003ZZ1",
		},
		{
			id: "cc000001-0000-0000-0000-000000000004",
			name: "Mariana Lopes",
			birthDate: "1995-11-30",
			specialities: ["Danca Criativa", "Ginastica"],
			phone: "912100004",
			email: "mariana.lopes@adcca.pt",
			nif: "111000004",
			cc: null,
		},
		{
			id: "cc000001-0000-0000-0000-000000000005",
			name: "Tiago Ferreira",
			birthDate: "1985-07-19",
			specialities: ["Futsal", "Voleibol"],
			phone: "912100005",
			email: "tiago.ferreira@adcca.pt",
			nif: "111000005",
			cc: "11100005ZZ2",
		},
		{
			id: "cc000001-0000-0000-0000-000000000006",
			name: "Catarina Neves",
			birthDate: "1993-02-04",
			specialities: ["Ginastica", "Danca Criativa"],
			phone: null,
			email: "catarina.neves@adcca.pt",
			nif: null,
			cc: null,
		},
		{
			id: "cc000001-0000-0000-0000-000000000007",
			name: "Andre Monteiro",
			birthDate: "1979-12-25",
			specialities: ["Futsal"],
			phone: "912100007",
			email: null,
			nif: "111000007",
			cc: null,
		},
		{
			id: "cc000001-0000-0000-0000-000000000008",
			name: "Joana Ribeiro",
			birthDate: null,
			specialities: ["Adapt. Meio Aquatico"],
			phone: "912100008",
			email: "joana.ribeiro@adcca.pt",
			nif: null,
			cc: null,
		},
	]),
}));

vi.mock("@/api/coaches", async () => {
	const adminMock = await vi.importMock<typeof import("@/api/admin")>("@/api/admin");
	return adminMock;
});

afterEach(() => {
	cleanup();
});

async function renderAndWait() {
	render(<CoachesPage />);
	await waitFor(() => {
		expect(screen.getAllByText("Ricardo Pinto").length).toBeGreaterThanOrEqual(1);
	});
}

describe("AdminCoaches", () => {
	it("should render coach names", async () => {
		await renderAndWait();

		expect(screen.getAllByText("Filipa Sousa").length).toBeGreaterThanOrEqual(1);
		expect(screen.getAllByText("Bruno Carvalho").length).toBeGreaterThanOrEqual(1);
		expect(screen.getAllByText("Joana Ribeiro").length).toBeGreaterThanOrEqual(1);
	});

	it("should display specialities as badges", async () => {
		await renderAndWait();

		// Specialities appear in filter dropdown AND as table badges
		expect(screen.getAllByText("Futsal").length).toBeGreaterThanOrEqual(2);
		expect(screen.getAllByText("Xadrez").length).toBeGreaterThanOrEqual(2);
	});

	it("should filter coaches by search text", async () => {
		const user = userEvent.setup();
		await renderAndWait();

		const searchInputs = screen.getAllByPlaceholderText("Nome ou email...");
		await user.type(searchInputs[0] as HTMLInputElement, "Filipa");

		await waitFor(() => {
			expect(screen.getAllByText("Filipa Sousa").length).toBeGreaterThanOrEqual(1);
			expect(screen.queryAllByText("Ricardo Pinto")).toHaveLength(0);
		});
	});

	it("should filter coaches by speciality", async () => {
		const user = userEvent.setup();
		await renderAndWait();

		const selects = screen.getAllByRole("combobox");
		const specialitySelect = selects.find(
			(s) => (s as HTMLSelectElement).id === "filter-speciality",
		) as HTMLSelectElement;
		await user.selectOptions(specialitySelect, "Xadrez");

		await waitFor(() => {
			expect(screen.getAllByText("Bruno Carvalho").length).toBeGreaterThanOrEqual(1);
			expect(screen.queryAllByText("Ricardo Pinto")).toHaveLength(0);
		});
	});

	it("should show empty message when no coaches match filters", async () => {
		const user = userEvent.setup();
		await renderAndWait();

		const searchInputs = screen.getAllByPlaceholderText("Nome ou email...");
		await user.type(searchInputs[0] as HTMLInputElement, "ZZZZZ");

		await waitFor(() => {
			expect(screen.getByText("Nenhum resultado com os filtros aplicados.")).toBeInTheDocument();
		});
	});

	it("should navigate to coach detail on row click", async () => {
		const user = userEvent.setup();
		await renderAndWait();

		await user.click(screen.getAllByText("Ricardo Pinto")[0] as HTMLElement);
		expect(mockNavigate).toHaveBeenCalledWith(
			"/admin/equipa-tecnica/cc000001-0000-0000-0000-000000000001",
		);
	});

	it("should show export dialog when Exportar is clicked", async () => {
		const user = userEvent.setup();
		await renderAndWait();

		await user.click(screen.getByText("Exportar"));
		expect(screen.getByText("Exportar dados")).toBeInTheDocument();
	});

	it("should render Imprimir button", async () => {
		await renderAndWait();

		expect(screen.getByText("Imprimir")).toBeInTheDocument();
	});

	it("should show create form when Novo treinador is clicked", async () => {
		const user = userEvent.setup();
		await renderAndWait();

		await user.click(screen.getByText("+ Novo treinador"));
		expect(screen.getByText("Novo treinador")).toBeInTheDocument();
		expect(screen.getByText("← Voltar à equipa técnica")).toBeInTheDocument();
	});

	it("should return to list when cancel is clicked in create form", async () => {
		const user = userEvent.setup();
		await renderAndWait();

		await user.click(screen.getByText("+ Novo treinador"));
		expect(screen.getByText("Novo treinador")).toBeInTheDocument();

		await user.click(screen.getByText("Cancelar"));
		expect(screen.getByText("Equipa Técnica")).toBeInTheDocument();
	});

	it("should navigate to new coach on successful create", async () => {
		const { createCoach } = await import("@/api/admin");
		const user = userEvent.setup();
		await renderAndWait();

		await user.click(screen.getByText("+ Novo treinador"));

		await user.type(screen.getByLabelText(/Nome \*/), "Novo Treinador");
		await user.click(screen.getByText("Criar treinador"));

		await waitFor(() => {
			expect(createCoach).toHaveBeenCalled();
			expect(mockNavigate).toHaveBeenCalledWith("/admin/equipa-tecnica/new-coach-id");
		});
	});
});
