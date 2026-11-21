import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CoachProfile } from "@/api/coachProfile";
import { ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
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
	tptdGrade: "GRAU_III",
	uefaGrade: "B",
	photoUrl: null,
	documents: [],
	profileComplete: true,
	missingFields: [],
};

/** Inside the coach panel, which is read-only for the admin pages it reuses. */
function show() {
	render(
		<MemoryRouter>
			<ReadOnlyProvider readOnly>
				<CoachProfilePage />
			</ReadOnlyProvider>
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
	it("lets the coach add their own photo, as the admin can on their record", () => {
		show();
		expect(screen.getByRole("button", { name: "Adicionar fotografia" })).toBeInTheDocument();
	});

	it("shows the coach's data, qualifications, documents and password change", () => {
		show();

		expect(screen.getByRole("heading", { name: "O meu perfil" })).toBeInTheDocument();
		expect(screen.getByText("Rita Costa")).toBeInTheDocument();
		expect(screen.getByText("TPTD-1")).toBeInTheDocument();
		expect(screen.getByText("Futsal")).toBeInTheDocument();
		expect(screen.getByText("Fotografia")).toBeInTheDocument();
		expect(screen.getByLabelText("Palavra-passe atual")).toBeInTheDocument();
	});

	it("edits the personal data in its own dialog and hands the result to the panel", async () => {
		show();

		await userEvent.click(screen.getByRole("button", { name: "Editar dados pessoais" }));
		await userEvent.clear(screen.getByLabelText(/Nome completo/));
		await userEvent.type(screen.getByLabelText(/Nome completo/), "Rita da Costa");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		await waitFor(() => expect(mocks.updateMyProfile).toHaveBeenCalledTimes(1));
		expect(mocks.updateMyProfile.mock.calls[0][0]).toMatchObject({ fullName: "Rita da Costa" });
		expect(mocks.updateMyProfile.mock.calls[0][0]).not.toHaveProperty("complete");
		expect(mocks.setProfile).toHaveBeenCalled();
		await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	});

	it("adds a sport in the qualifications dialog", async () => {
		show();

		await userEvent.click(screen.getByRole("button", { name: "Editar qualificações" }));
		await userEvent.click(screen.getByRole("button", { name: "Xadrez" }));
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		await waitFor(() =>
			expect(mocks.updateMyProfile.mock.calls[0][0]).toMatchObject({
				sports: ["Futsal", "Xadrez"],
			}),
		);
	});

	it("does not save a profile with a missing name or a malformed field, and says why", async () => {
		show();

		await userEvent.click(screen.getByRole("button", { name: "Editar dados pessoais" }));
		await userEvent.clear(screen.getByLabelText(/Nome completo/));
		await userEvent.clear(screen.getByLabelText(/Telemóvel/));
		await userEvent.type(screen.getByLabelText(/Telemóvel/), "123");
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		const alert = await screen.findByRole("alert");
		expect(alert).toHaveTextContent("Indique o seu nome completo");
		expect(alert).toHaveTextContent("Telemóvel inválido");
		expect(mocks.updateMyProfile).not.toHaveBeenCalled();
		expect(screen.getByRole("dialog")).toBeInTheDocument();
	});

	it("shows why saving failed and keeps the dialog open", async () => {
		mocks.updateMyProfile.mockRejectedValue(new Error("Sem ligação"));
		show();

		await userEvent.click(screen.getByRole("button", { name: "Editar dados pessoais" }));
		await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

		expect(await screen.findByRole("alert")).toHaveTextContent("Sem ligação");
		expect(screen.getByRole("dialog")).toBeInTheDocument();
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
