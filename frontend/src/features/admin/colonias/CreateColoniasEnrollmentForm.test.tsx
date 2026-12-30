import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CreateColoniasEnrollmentForm } from "./CreateColoniasEnrollmentForm";

const api = vi.hoisted(() => ({
	createAdminColoniasEnrollment: vi.fn(),
	fetchAdminColoniasEdition: vi.fn(),
}));
const people = vi.hoisted(() => ({ searchAthletesAdmin: vi.fn(), searchParents: vi.fn() }));
vi.mock("@/api/adminColonias", () => api);
vi.mock("@/api/athletes", () => people);
vi.mock("@/api/parents", () => people);

beforeEach(() => {
	vi.clearAllMocks();
	api.createAdminColoniasEnrollment.mockResolvedValue({});
	api.fetchAdminColoniasEdition.mockResolvedValue({ id: "ed1", name: "Colónias 2027" });
	people.searchAthletesAdmin.mockResolvedValue([
		{ id: "ath-1", name: "Rita Silva", birthDate: "2018-03-01", gender: "F" },
	]);
	people.searchParents.mockResolvedValue([
		{ id: "p-1", name: "Joana Costa", email: "joana@example.pt" },
	]);
});
afterEach(cleanup);

function show(address = "/admin/colonias/new?edition=ed1") {
	render(
		<MemoryRouter initialEntries={[address]}>
			<Routes>
				<Route path="/admin/colonias/new" element={<CreateColoniasEnrollmentForm />} />
				<Route path="/admin/colonias" element={<p>Lista</p>} />
			</Routes>
		</MemoryRouter>,
	);
}
const send = () => userEvent.click(screen.getByRole("button", { name: "Criar inscrição" }));

describe("CreateColoniasEnrollmentForm", () => {
	it("books an athlete, whose guardian the club already knows", async () => {
		show();

		await userEvent.type(await screen.findByRole("combobox"), "rita");
		await userEvent.click(await screen.findByText("Rita Silva"));
		await send();

		expect(await screen.findByText("Lista")).toBeInTheDocument();
		expect(api.createAdminColoniasEnrollment).toHaveBeenCalledWith({
			editionId: "ed1",
			athleteId: "ath-1",
			childName: "Rita Silva",
			childBirthDate: "2018-03-01",
		});
	});

	it("books any other child under the guardian chosen", async () => {
		show();

		await userEvent.click(await screen.findByLabelText("Não atleta"));
		await userEvent.type(screen.getByPlaceholderText("Pesquisar por nome ou email do EE"), "joana");
		await userEvent.click(await screen.findByText("Joana Costa"));
		await userEvent.type(screen.getByLabelText(/^Nome/), "Tomás Costa");
		fireEvent.change(screen.getByLabelText(/Data de nascimento/), {
			target: { value: "2017-06-05" },
		});
		await userEvent.selectOptions(screen.getByLabelText(/Ano escolar/), "4.º Ano");
		await userEvent.type(screen.getByPlaceholderText("Opcional"), "Sem glúten");
		await send();

		await waitFor(() =>
			expect(api.createAdminColoniasEnrollment).toHaveBeenCalledWith({
				editionId: "ed1",
				parentId: "p-1",
				childName: "Tomás Costa",
				childBirthDate: "2017-06-05",
				schoolYear: "ANO_4",
				observations: "Sem glúten",
			}),
		);
	});

	it("keeps what was typed for each kind of child, and sends only what the booking is for", async () => {
		show();
		await userEvent.click(await screen.findByLabelText("Não atleta"));
		await userEvent.type(screen.getByLabelText(/^Nome/), "Tomás Costa");

		await userEvent.click(screen.getByLabelText("Atleta ADCCA"));
		await userEvent.type(screen.getByRole("combobox"), "rita");
		await userEvent.click(await screen.findByText("Rita Silva"));
		await userEvent.click(screen.getByLabelText("Não atleta"));
		expect(screen.getByLabelText(/^Nome/)).toHaveValue("Tomás Costa");
		await userEvent.click(screen.getByLabelText("Atleta ADCCA"));
		await send();

		await waitFor(() =>
			expect(api.createAdminColoniasEnrollment).toHaveBeenCalledWith({
				editionId: "ed1",
				athleteId: "ath-1",
				childName: "Rita Silva",
				childBirthDate: "2018-03-01",
			}),
		);
	});

	it("asks for the athlete, or for the guardian of any other child", async () => {
		show();
		await screen.findByRole("combobox");

		await send();
		expect(screen.getByText("É necessário selecionar um atleta.")).toBeInTheDocument();

		await userEvent.click(screen.getByLabelText("Não atleta"));
		await userEvent.type(screen.getByLabelText(/^Nome/), "Tomás Costa");
		fireEvent.change(screen.getByLabelText(/Data de nascimento/), {
			target: { value: "2017-06-05" },
		});
		await send();
		expect(
			screen.getByText("É necessário selecionar um encarregado de educação."),
		).toBeInTheDocument();
		expect(api.createAdminColoniasEnrollment).not.toHaveBeenCalled();
	});

	it("goes back to the list when opened without an edition", async () => {
		show("/admin/colonias/new");

		expect(await screen.findByText("Lista")).toBeInTheDocument();
	});
});
