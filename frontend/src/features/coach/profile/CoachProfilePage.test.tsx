import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CoachProfile } from "@/api/coachProfile";
import { CoachProfilePage } from "./CoachProfilePage";

const mocks = vi.hoisted(() => ({
	updateMyProfile: vi.fn(),
	setProfile: vi.fn(),
	reload: vi.fn(),
	state: { status: "ready", profile: null, error: null } as {
		status: string;
		profile: CoachProfile | null;
		error: string | null;
	},
}));

vi.mock("@/api/coachProfile", () => ({
	updateMyProfile: mocks.updateMyProfile,
	coachDocumentSource: {},
}));
vi.mock("@/auth/AuthContext", () => ({
	useAuth: () => ({ user: { isAdmin: false }, changePassword: vi.fn() }),
}));
vi.mock("./CoachProfileContext", () => ({
	useCoachProfile: () => ({ ...mocks.state, setProfile: mocks.setProfile, reload: mocks.reload }),
}));

const profile: CoachProfile = {
	id: "c1",
	fullName: "Rita Costa",
	email: "rita@adcca.pt",
	birthDate: "1990-05-01",
	phone: "912345678",
	nif: "123456789",
	cc: null,
	ccValidity: null,
	sports: ["Futsal"],
	availableSports: ["Futsal", "Xadrez"],
	tptdNumber: "TPTD-1",
	tptdValidUntil: "2027-06-30",
	uefaGrade: "B",
	uefaValidUntil: "2028-01-31",
	photoUrl: null,
	documents: [],
	profileComplete: true,
	missingFields: [],
};

function show() {
	render(
		<MemoryRouter>
			<CoachProfilePage />
		</MemoryRouter>,
	);
}

beforeEach(() => {
	mocks.updateMyProfile.mockReset().mockImplementation(async (u) => ({ ...profile, ...u }));
	mocks.setProfile.mockReset();
	mocks.reload.mockReset();
	mocks.state = { status: "ready", profile, error: null };
});

afterEach(() => {
	cleanup();
});

describe("CoachProfilePage", () => {
	it("shows the coach's data, qualifications, documents and password change", () => {
		show();

		expect(screen.getByRole("heading", { name: "O meu perfil" })).toBeInTheDocument();
		expect(screen.getByLabelText(/Nome completo/)).toHaveValue("Rita Costa");
		expect(screen.getByLabelText("N.º da cédula")).toHaveValue("TPTD-1");
		expect(screen.getByRole("button", { name: "Futsal" })).toHaveAttribute("aria-pressed", "true");
		expect(screen.getByText("Fotografia")).toBeInTheDocument();
		expect(screen.getByLabelText("Palavra-passe atual")).toBeInTheDocument();
	});

	it("saves the edits, hands the result to the panel and confirms", async () => {
		show();

		await userEvent.clear(screen.getByLabelText(/Nome completo/));
		await userEvent.type(screen.getByLabelText(/Nome completo/), "Rita da Costa");
		await userEvent.click(screen.getByRole("button", { name: "Xadrez" }));
		await userEvent.click(screen.getByRole("button", { name: "Guardar alterações" }));

		await waitFor(() => expect(mocks.updateMyProfile).toHaveBeenCalledTimes(1));
		expect(mocks.updateMyProfile.mock.calls[0][0]).toMatchObject({
			fullName: "Rita da Costa",
			sports: ["Futsal", "Xadrez"],
		});
		expect(mocks.updateMyProfile.mock.calls[0][0]).not.toHaveProperty("complete");
		expect(mocks.setProfile).toHaveBeenCalled();
		expect(await screen.findByText("Alterações guardadas")).toBeInTheDocument();
	});

	it("does not save a profile with a missing name or a malformed field, and says why", async () => {
		show();

		await userEvent.clear(screen.getByLabelText(/Nome completo/));
		await userEvent.clear(screen.getByLabelText(/Telemóvel/));
		await userEvent.type(screen.getByLabelText(/Telemóvel/), "123");
		await userEvent.click(screen.getByRole("button", { name: "Guardar alterações" }));

		const alert = screen.getByRole("alert");
		expect(alert).toHaveTextContent("Indique o seu nome completo");
		expect(alert).toHaveTextContent("Telemóvel inválido");
		expect(mocks.updateMyProfile).not.toHaveBeenCalled();
	});

	it("shows why saving failed, without claiming it saved", async () => {
		mocks.updateMyProfile.mockRejectedValue(new Error("Sem ligação"));
		show();

		await userEvent.click(screen.getByRole("button", { name: "Guardar alterações" }));

		expect(await screen.findByRole("alert")).toHaveTextContent("Sem ligação");
		expect(screen.queryByText("Alterações guardadas")).toBeNull();
	});

	it("explains an account without a coach record instead of an empty form", () => {
		mocks.state = { status: "not-a-coach", profile: null, error: null };

		show();

		expect(screen.getByRole("status")).toHaveTextContent("não está associada a um treinador");
		expect(screen.queryByLabelText(/Nome completo/)).toBeNull();
	});

	it("shows the load error when there is no profile", () => {
		mocks.state = { status: "error", profile: null, error: "Sem ligação" };

		show();

		expect(screen.getByRole("alert")).toHaveTextContent("Sem ligação");
	});
});
