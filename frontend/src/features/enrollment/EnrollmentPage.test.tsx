import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { submitEnrollment } from "@/api/client";
import { EnrollmentPage } from "./EnrollmentPage";

beforeAll(() => {
	Element.prototype.scrollIntoView = vi.fn();
});

vi.mock("@/api/client", () => ({
	fetchActivities: vi.fn().mockResolvedValue([
		{
			sport: "Futsal",
			level: "BENJAMINS",
			program: "Regular",
			price: 25,
			location: "Pavilhão",
			birthYears: [2017],
			schoolYears: ["ANO_2"],
			scheduleOptions: [{ slots: [{ weekday: "MONDAY", startTime: "18:00", endTime: "19:00" }] }],
			note: null,
		},
	]),
	fetchSchedulesContent: vi
		.fn()
		.mockResolvedValue({ siblingDiscount: 10, multiActivityDiscount: 10, infoItems: [] }),
	fetchActiveSeason: vi.fn().mockResolvedValue({ name: "2026/2027" }),
	matchAthlete: vi.fn().mockResolvedValue({ tier: "NONE" }),
	submitEnrollment: vi.fn(),
	submitRenewal: vi.fn(),
}));

vi.mock("@/api/parentVerification", () => ({
	getParentVerificationToken: () => "verified-token",
	hasParentVerificationFor: () => true,
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const next = () => userEvent.click(screen.getByRole("button", { name: /Continuar/ }));

/** Answers Sim or Não to the question whose text matches. */
async function answer(question: RegExp, option: "Sim" | "Não") {
	const group = screen.getByRole("group", { name: question });
	await userEvent.click(within(group).getByRole("radio", { name: option }));
}

describe("EnrollmentPage", () => {
	it("takes a new child from the activities to the uploads and sends what was typed", async () => {
		vi.mocked(submitEnrollment).mockResolvedValue({
			submissionId: "s1",
			athleteId: "a1",
			parentId: "p1",
			enrollmentCount: 1,
			athleteName: "Ana Maria Costa",
			whatsappLinks: [],
			calendarLinks: [],
			uploadToken: null,
			enrollments: [
				{ sport: "Futsal", level: "BENJAMINS", status: "ACTIVE", waitlistPosition: null },
			],
		});
		render(
			<MemoryRouter>
				<EnrollmentPage />
			</MemoryRouter>,
		);

		fireEvent.change(await screen.findByLabelText("Data de nascimento"), {
			target: { value: "2017-05-15" },
		});
		await userEvent.selectOptions(screen.getByLabelText("Ano escolar"), "ANO_2");
		await userEvent.click(screen.getByRole("button", { name: /^Futsal/ }));
		await next();

		await userEvent.type(await screen.findByLabelText("Nome completo"), " Ana Maria Costa ");
		await userEvent.selectOptions(screen.getByLabelText("Género"), "F");
		await answer(/escola do Colégio/, "Sim");
		await answer(/educador/, "Não");
		await userEvent.type(screen.getByLabelText("NIF"), "123456789");
		await userEvent.type(screen.getByLabelText("Código postal"), "4780035");
		await userEvent.type(screen.getByLabelText(/^Altura/), "130");
		await next();

		await answer(/A Ana Costa tem algum/, "Sim");
		await answer(/A Ana Costa é filha/, "Não");
		await next();

		await userEvent.type(await screen.findByLabelText("Nome completo"), "Rui Costa");
		await userEvent.selectOptions(screen.getByLabelText("Grau de parentesco"), "Tutor/a legal");
		await userEvent.type(screen.getByLabelText("Telemóvel"), "+351 912 345 678");
		await userEvent.type(screen.getByLabelText("Email"), "Rui.Costa@Example.com");
		await answer(/WhatsApp/, "Sim");
		await next();

		expect(screen.getByText("Ana Maria Costa")).toBeInTheDocument();
		expect(screen.getByText("Futsal · BENJAMINS")).toBeInTheDocument();
		await userEvent.type(screen.getByLabelText(/^Observações/), " Chega às 18h ");
		const [cancel, data] = screen.getAllByRole("checkbox");
		await userEvent.click(cancel as HTMLElement);
		await userEvent.click(data as HTMLElement);
		await userEvent.click(screen.getByRole("button", { name: "Submeter inscrição" }));

		await waitFor(() => expect(submitEnrollment).toHaveBeenCalledTimes(1));
		expect(vi.mocked(submitEnrollment).mock.calls[0]).toEqual([
			{
				athlete: {
					name: "Ana Maria Costa",
					birthDate: "2017-05-15",
					gender: "F",
					schoolYear: "ANO_2",
					nif: "123456789",
					idDocumentType: "CITIZEN_CARD",
					zipCode: "4780-035",
					height: 130,
					isCaldinhasStudent: true,
					isEducatorChild: false,
				},
				parent: {
					name: "Rui Costa",
					email: "rui.costa@example.com",
					phone: "912345678",
					idDocumentType: "CITIZEN_CARD",
					relation: "TUTOR",
					whatsAppConsent: true,
				},
				selections: [{ sport: "Futsal", level: "BENJAMINS" }],
				hasSibling: true,
				isCoachChild: false,
				consentCancel: true,
				consentData: true,
				observations: "Chega às 18h",
			},
			"verified-token",
			expect.any(String),
		]);
		expect(await screen.findByText("Inscrição submetida com sucesso!")).toBeInTheDocument();
	});
});
