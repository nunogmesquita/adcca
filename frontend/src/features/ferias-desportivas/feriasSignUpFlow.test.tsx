import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { submitFeriasDesportivasEnrollment } from "@/api/feriasDesportivas";
import { FeriasDesportivasEnrollmentPage } from "./FeriasDesportivasEnrollmentPage";

beforeAll(() => {
	Element.prototype.scrollIntoView = vi.fn();
});

const natal = vi.hoisted(() => ({
	id: "f1",
	name: "Natal 2027",
	type: "CHRISTMAS",
	season: "2026/2027",
	startDate: "2027-12-20",
	endDate: "2027-12-22",
	isOpen: true,
	observations: null,
	maxCapacity: null,
	waitlistEnabled: false,
	enrollmentCount: 0,
	pricePerDayAthlete: 10,
	pricePerDayNonAthlete: 12,
	pricePerWeekAthlete: null,
	pricePerWeekNonAthlete: null,
	pricePerEditionAthlete: null,
	pricePerEditionNonAthlete: null,
	siblingDiscountPercent: 10,
	educatorDiscountPercent: 20,
	dailyPrograms: [],
	holidays: [],
	days: [],
	posterUrl: null,
	createdAt: null,
}));

vi.mock("@/api/feriasDesportivas", async (original) => ({
	...(await original<typeof import("@/api/feriasDesportivas")>()),
	fetchAllFeriasDesportivasEditions: vi.fn(async () => [natal]),
	submitFeriasDesportivasEnrollment: vi.fn(),
}));
vi.mock("@/api/client", async (original) => ({
	...(await original<typeof import("@/api/client")>()),
	fetchMyAthletes: vi.fn().mockResolvedValue([
		{
			id: "a1",
			name: "João Pedro Silva",
			birthDate: "2017-05-15",
			gender: "M",
			isEducatorChild: true,
		},
		{ id: "a2", name: "Rita Silva", birthDate: "2008-05-15", gender: "F" },
	]),
	matchAthlete: vi.fn().mockResolvedValue({ tier: "NONE" }),
}));
vi.mock("@/api/parentVerification", () => ({
	getParentVerificationToken: () => "verified-token",
	hasParentVerificationFor: () => true,
}));

beforeEach(async () => {
	vi.mocked(submitFeriasDesportivasEnrollment).mockResolvedValue({
		waitlisted: false,
		merged: false,
		amount: 19.2,
	} as never);
	render(
		<MemoryRouter>
			<FeriasDesportivasEnrollmentPage />
		</MemoryRouter>,
	);
	await userEvent.click(await screen.findByRole("button", { name: /Natal/ }));
});
afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const next = () => userEvent.click(screen.getByRole("button", { name: /Continuar/ }));

async function yes(question: RegExp) {
	const group = screen.getByRole("group", { name: question });
	await userEvent.click(within(group).getByRole("radio", { name: "Sim" }));
}

/** The first two days of the edition, both health declarations, and send. */
async function chooseDaysAndConfirm() {
	await userEvent.click(await screen.findByRole("checkbox", { name: /segunda, 20/ }));
	await userEvent.click(screen.getByRole("checkbox", { name: /terça, 21/ }));
	await next();
	await userEvent.click(screen.getByLabelText(/fisicamente apto/));
	await userEvent.click(screen.getByLabelText(/não tem quaisquer contraindicações/));
}
const confirm = async () => {
	await userEvent.click(screen.getByRole("button", { name: "Confirmar inscrição" }));
	await waitFor(() => expect(submitFeriasDesportivasEnrollment).toHaveBeenCalledOnce());
};

describe("Férias Desportivas sign-up", () => {
	it("sends a new child with their guardian's details and their days", async () => {
		await userEvent.click(screen.getByRole("button", { name: /Nova criança/ }));
		await userEvent.type(screen.getByLabelText("Nome completo"), "Ana Costa");
		fireEvent.change(screen.getByLabelText("Data de nascimento"), {
			target: { value: "2017-03-02" },
		});
		await userEvent.type(screen.getByLabelText("NIF da criança"), "123456789");
		await yes(/educador/);
		await next();
		await userEvent.type(screen.getByLabelText("Nome"), "Rui Costa");
		await userEvent.type(screen.getByLabelText("Email"), "rui@example.com");
		await userEvent.type(screen.getByLabelText("Telemóvel"), "912345678");
		await next();
		await chooseDaysAndConfirm();
		// Two days at 12 €, less the educator's 20%.
		expect(screen.getByText("Total a pagar").parentElement).toHaveTextContent(/19,20/);
		await confirm();

		expect(submitFeriasDesportivasEnrollment).toHaveBeenCalledWith(
			{
				editionId: "f1",
				childName: "Ana Costa",
				childBirthDate: "2017-03-02",
				childNif: "123456789",
				selectedDays: ["2027-12-20", "2027-12-21"],
				healthDeclaration: true,
				siblingDiscount: false,
				educatorChild: true,
				siblings: [],
				parentName: "Rui Costa",
				parentEmail: "rui@example.com",
				parentPhone: "912345678",
			},
			"verified-token",
		);
		expect(await screen.findByText("Inscrição efetuada!")).toBeInTheDocument();
	});

	it("sends an athlete by their record, priced as an athlete with their own educator answer", async () => {
		await userEvent.click(screen.getByRole("button", { name: /Atleta ADCCA/ }));
		await userEvent.click(await screen.findByRole("button", { name: /Rita Silva/ }));
		expect(screen.getByText(/destinam-se a crianças dos 6/)).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: /João Pedro Silva/ }));
		await chooseDaysAndConfirm();
		// Two days at the athlete's 10 €, less the educator's 20%.
		expect(screen.getByText("Total a pagar").parentElement).toHaveTextContent(/16,00/);
		await confirm();

		expect(submitFeriasDesportivasEnrollment).toHaveBeenCalledWith(
			{
				editionId: "f1",
				athleteId: "a1",
				childName: "João Pedro Silva",
				childBirthDate: "2017-05-15",
				selectedDays: ["2027-12-20", "2027-12-21"],
				healthDeclaration: true,
				siblingDiscount: false,
				siblings: [],
			},
			"verified-token",
		);
	});
});
