import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AthleteDetail } from "@/api/athletes";
import { CreateEnrollmentForm } from "./CreateEnrollmentForm";

const api = vi.hoisted(() => ({
	createAdminEnrollment: vi.fn(),
	fetchAthleteById: vi.fn(),
	fetchLevelsBySport: vi.fn(),
	fetchSports: vi.fn(),
}));

vi.mock("@/api/activities", () => api);
vi.mock("@/api/athletes", () => api);
vi.mock("@/api/enrollments", () => api);
vi.mock("@/hooks/useActiveSeason", () => ({
	useActiveSeason: () => ({ season: "2026/2027", endDate: "2027-07-31", loading: false }),
}));
vi.mock("@/hooks/useActivityGroups", () => ({
	useActivityGroups: () => ({
		activities: [{ sport: "Futsal", level: "Petizes", birthYears: [2016], schoolYears: [] }],
	}),
}));

const onFile = {
	id: "a1",
	name: "João Silva",
	birthDate: "2016-05-15",
	gender: "M",
	schoolYear: "ANO_4",
	isCaldinhasStudent: false,
	isEducatorChild: false,
	parent: {
		id: "p1",
		name: "Maria Silva",
		email: "maria@example.com",
		phone: "912345678",
		relation: "MAE",
		whatsAppConsent: true,
	},
} as AthleteDetail;

async function chooseFutsal(user: UserEvent) {
	await screen.findByRole("option", { name: "Futsal" });
	await user.selectOptions(screen.getByLabelText(/^Modalidade/), "Futsal");
	await screen.findByRole("option", { name: "Petizes" });
	await user.selectOptions(screen.getByLabelText(/^Escalão/), "Petizes");
}

/** The form's section with this heading: the athlete and the guardian have the same labels. */
function section(title: string) {
	return within(screen.getByRole("heading", { name: title }).parentElement as HTMLElement);
}

describe("CreateEnrollmentForm", () => {
	afterEach(cleanup);

	beforeEach(() => {
		vi.clearAllMocks();
		api.fetchSports.mockResolvedValue(["Futsal"]);
		api.fetchLevelsBySport.mockResolvedValue(["Petizes"]);
		api.createAdminEnrollment.mockResolvedValue({});
	});

	// What is sent replaces the record of a guardian already on file, so nothing may be assumed.
	it("asks how the guardian is related instead of assuming the father", () => {
		render(<CreateEnrollmentForm season="2026/2027" onSave={vi.fn()} onCancel={vi.fn()} />);

		const relation = section("Encarregado de educação").getByLabelText(/^Parentesco/);
		expect(relation).toHaveValue("");
		expect(relation).toBeRequired();
	});

	it("sends the validity of the new athlete's card", async () => {
		const user = userEvent.setup();
		const onSave = vi.fn();
		render(<CreateEnrollmentForm season="2026/2027" onSave={onSave} onCancel={vi.fn()} />);

		const athlete = section("Atleta");
		await user.type(athlete.getByLabelText(/^Nome/), "Ana Costa");
		fireEvent.change(athlete.getByLabelText(/^Data de nascimento/), {
			target: { value: "2016-03-04" },
		});
		await user.selectOptions(athlete.getByLabelText(/^Género/), "F");
		fireEvent.change(athlete.getByLabelText("Validade do documento"), {
			target: { value: "2031-05-20" },
		});
		const parent = section("Encarregado de educação");
		await user.type(parent.getByLabelText(/^Nome/), "Rui Costa");
		await user.type(parent.getByLabelText(/^Email/), "rui@example.com");
		await user.type(parent.getByLabelText(/^Telemóvel/), "912345678");
		await user.selectOptions(parent.getByLabelText(/^Parentesco/), "PAI");
		await chooseFutsal(user);
		await user.click(screen.getByRole("button", { name: "Criar inscrição" }));

		await waitFor(() => expect(onSave).toHaveBeenCalled());
		const [request] = api.createAdminEnrollment.mock.calls[0] ?? [];
		expect(request.athlete).toMatchObject({ name: "Ana Costa", ccValidity: "2031-05-20" });
	});

	it("enrols the athlete it was opened from, without creating another", async () => {
		api.fetchAthleteById.mockResolvedValue(onFile);
		const user = userEvent.setup();
		const onSave = vi.fn();
		render(
			<CreateEnrollmentForm
				season="2026/2027"
				preselectedAthleteId="a1"
				onSave={onSave}
				onCancel={vi.fn()}
			/>,
		);
		expect(await screen.findByText("João Silva")).toBeInTheDocument();
		expect(section("Atleta").queryByRole("textbox")).toBeNull();

		await chooseFutsal(user);
		await user.click(screen.getByRole("button", { name: "Criar inscrição" }));

		await waitFor(() => expect(onSave).toHaveBeenCalled());
		const [request] = api.createAdminEnrollment.mock.calls[0] ?? [];
		expect(request).toMatchObject({
			athleteId: "a1",
			athlete: { name: "João Silva" },
			parent: { name: "Maria Silva", phone: "912345678" },
			selections: [{ sport: "Futsal", level: "Petizes" }],
		});
	});

	it("creates another athlete once the admin chooses to change who it is for", async () => {
		api.fetchAthleteById.mockResolvedValue(onFile);
		const user = userEvent.setup();
		render(
			<CreateEnrollmentForm
				season="2026/2027"
				preselectedAthleteId="a1"
				onSave={vi.fn()}
				onCancel={vi.fn()}
			/>,
		);
		await user.click(await screen.findByRole("button", { name: "Alterar atleta" }));
		await user.clear(section("Atleta").getByLabelText(/^Nome/));
		await user.type(section("Atleta").getByLabelText(/^Nome/), "Rita Silva");
		await chooseFutsal(user);
		await user.click(screen.getByRole("button", { name: "Criar inscrição" }));

		await waitFor(() => expect(api.createAdminEnrollment).toHaveBeenCalled());
		const [request] = api.createAdminEnrollment.mock.calls[0] ?? [];
		expect(request.athleteId).toBeUndefined();
		expect(request.athlete.name).toBe("Rita Silva");
	});

	it("leaves it to the server to say what the record of an athlete on file lacks", async () => {
		api.fetchAthleteById.mockResolvedValue({
			...onFile,
			parent: { ...onFile.parent, phone: null },
		});
		api.createAdminEnrollment.mockRejectedValue(new Error("refused"));
		const user = userEvent.setup();
		render(
			<CreateEnrollmentForm
				season="2026/2027"
				preselectedAthleteId="a1"
				onSave={vi.fn()}
				onCancel={vi.fn()}
			/>,
		);
		await chooseFutsal(user);
		await user.click(screen.getByRole("button", { name: "Criar inscrição" }));

		await waitFor(() => expect(api.createAdminEnrollment).toHaveBeenCalled());
	});

	it("offers to try again when the athlete can't be loaded, not an empty form", async () => {
		api.fetchAthleteById.mockRejectedValueOnce(new Error("offline")).mockResolvedValue(onFile);
		render(
			<CreateEnrollmentForm
				season="2026/2027"
				preselectedAthleteId="a1"
				onSave={vi.fn()}
				onCancel={vi.fn()}
			/>,
		);
		expect(await screen.findByText("Erro ao carregar dados do atleta.")).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Criar inscrição" })).toBeNull();

		await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));

		expect(await screen.findByText("João Silva")).toBeInTheDocument();
	});
});
