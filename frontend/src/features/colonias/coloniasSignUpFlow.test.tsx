import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { submitColoniasEnrollment } from "@/api/colonias";
import { ColoniasEnrollmentPage } from "./ColoniasEnrollmentPage";

beforeAll(() => {
	Element.prototype.scrollIntoView = vi.fn();
});

vi.mock("@/api/colonias", () => ({
	fetchOpenColoniasEditions: vi.fn().mockResolvedValue([
		{
			id: "e1",
			name: "Colónias Julho",
			startDate: "2027-07-19",
			endDate: "2027-07-23",
			price: 130,
			maxCapacity: null,
			enrollmentCount: 0,
			waitlistEnabled: false,
			isOpen: true,
			observations: null,
		},
	]),
	submitColoniasEnrollment: vi.fn(),
}));
vi.mock("@/api/client", async (original) => ({
	...(await original<typeof import("@/api/client")>()),
	fetchMyAthletes: vi
		.fn()
		.mockResolvedValue([
			{ id: "a1", name: "João Pedro Silva", birthDate: "2017-05-15", gender: "M" },
		]),
}));
vi.mock("@/api/parentVerification", () => ({
	getParentVerificationToken: () => "verified-token",
	hasParentVerificationFor: () => true,
}));

beforeEach(() => {
	vi.mocked(submitColoniasEnrollment).mockResolvedValue({ waitlisted: false } as never);
	render(
		<MemoryRouter>
			<ColoniasEnrollmentPage />
		</MemoryRouter>,
	);
});
afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const next = () => userEvent.click(screen.getByRole("button", { name: /Continuar/ }));

async function chooseEditionAndConfirm() {
	await userEvent.click(await screen.findByRole("button", { name: /Colónias Julho/ }));
	await next();
	await userEvent.type(screen.getByLabelText(/Observações/), "Alergia a amendoins");
	await userEvent.click(screen.getByRole("button", { name: "Confirmar inscrição" }));
	await waitFor(() => expect(submitColoniasEnrollment).toHaveBeenCalledOnce());
}

describe("Colónias sign-up", () => {
	it("sends a new child with their guardian's details", async () => {
		await userEvent.click(await screen.findByRole("button", { name: /Nova criança/ }));
		await userEvent.type(screen.getByLabelText("Nome completo"), "Ana Costa");
		fireEvent.change(screen.getByLabelText("Data de nascimento"), {
			target: { value: "2017-03-02" },
		});
		await userEvent.selectOptions(screen.getByLabelText(/Ano escolar/), "ANO_4");
		await next();
		await userEvent.type(screen.getByLabelText("Nome"), "Rui Costa");
		await userEvent.type(screen.getByLabelText("Email"), "rui@example.com");
		await userEvent.type(screen.getByLabelText("Telemóvel"), "+351 912 345 678");
		await next();
		await chooseEditionAndConfirm();

		expect(submitColoniasEnrollment).toHaveBeenCalledWith(
			{
				editionId: "e1",
				childName: "Ana Costa",
				childBirthDate: "2017-03-02",
				schoolYear: "ANO_4",
				observations: "Alergia a amendoins",
				parentName: "Rui Costa",
				parentEmail: "rui@example.com",
				parentPhone: "912345678",
			},
			"verified-token",
		);
		expect(await screen.findByText("Inscrição efetuada!")).toBeInTheDocument();
	});

	it("sends an athlete by their record, with no guardian details", async () => {
		await userEvent.click(await screen.findByRole("button", { name: /Atleta ADCCA/ }));
		await userEvent.click(await screen.findByRole("button", { name: /João Pedro Silva/ }));
		await chooseEditionAndConfirm();

		expect(submitColoniasEnrollment).toHaveBeenCalledWith(
			{
				editionId: "e1",
				athleteId: "a1",
				childName: "João Pedro Silva",
				childBirthDate: "2017-05-15",
				observations: "Alergia a amendoins",
			},
			"verified-token",
		);
	});
});
