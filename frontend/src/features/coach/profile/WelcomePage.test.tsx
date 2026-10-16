import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CoachProfile } from "@/api/coachProfile";
import { WelcomePage } from "./WelcomePage";

const mocks = vi.hoisted(() => ({
	updateMyProfile: vi.fn(),
	setProfile: vi.fn(),
	reload: vi.fn(),
	profile: null as CoachProfile | null,
}));

vi.mock("@/api/coachProfile", () => ({
	updateMyProfile: mocks.updateMyProfile,
	coachDocumentSource: {},
}));
vi.mock("./CoachProfileContext", () => ({
	useCoachProfile: () => ({
		status: "ready",
		profile: mocks.profile,
		error: null,
		setProfile: mocks.setProfile,
		reload: mocks.reload,
	}),
}));

function profile(overrides: Partial<CoachProfile> = {}): CoachProfile {
	return {
		id: "c1",
		givenName: "Rita",
		familyName: "Costa",
		email: "rita@adcca.pt",
		birthDate: null,
		phone: null,
		nif: null,
		cc: null,
		ccValidity: null,
		sports: [],
		availableSports: ["Futsal", "Xadrez"],
		tptdNumber: null,
		tptdValidUntil: null,
		uefaGrade: null,
		uefaValidUntil: null,
		photoUrl: null,
		documents: [],
		profileComplete: false,
		missingFields: ["phone", "birthDate"],
		...overrides,
	};
}

function show() {
	return render(
		<MemoryRouter initialEntries={["/treinador/boas-vindas"]}>
			<Routes>
				<Route path="/treinador/boas-vindas" element={<WelcomePage />} />
				<Route path="/treinador" element={<p>Painel</p>} />
			</Routes>
		</MemoryRouter>,
	);
}

async function fillRequired() {
	await userEvent.type(screen.getByLabelText(/Telemóvel/), "912345678");
	await userEvent.type(screen.getByLabelText(/Data de nascimento/), "1990-05-01");
}

const next = () => userEvent.click(screen.getByRole("button", { name: "Continuar" }));

beforeEach(() => {
	mocks.updateMyProfile.mockReset().mockImplementation(async (u) => ({ ...profile(), ...u }));
	mocks.setProfile.mockReset();
	mocks.reload.mockReset();
	mocks.profile = profile();
});

afterEach(() => {
	cleanup();
});

describe("WelcomePage", () => {
	it("starts on the personal step with what the admin already filled in", () => {
		show();

		expect(screen.getByRole("heading", { name: "Bem-vindo à ADCCA" })).toBeInTheDocument();
		expect(screen.getByLabelText(/Nome próprio/)).toHaveValue("Rita");
		expect(screen.getByLabelText(/Apelido/)).toHaveValue("Costa");
		expect(screen.getByText("rita@adcca.pt")).toBeInTheDocument();
	});

	it("does not move on without a phone and a birth date, and says which", async () => {
		show();

		await next();

		expect(screen.getByRole("alert")).toHaveTextContent("Indique o telemóvel para continuar");
		expect(screen.getByRole("alert")).toHaveTextContent(
			"Indique a data de nascimento para continuar",
		);
		expect(mocks.updateMyProfile).not.toHaveBeenCalled();
	});

	it("does not move on with a malformed field", async () => {
		show();
		await fillRequired();
		await userEvent.type(screen.getByLabelText("NIF"), "123456780");

		await next();

		expect(screen.getByRole("alert")).toHaveTextContent("NIF inválido");
		expect(mocks.updateMyProfile).not.toHaveBeenCalled();
	});

	it("saves a step as the coach moves on, without finishing yet", async () => {
		show();
		await fillRequired();

		await next();

		await waitFor(() => expect(mocks.updateMyProfile).toHaveBeenCalledTimes(1));
		const sent = mocks.updateMyProfile.mock.calls[0][0];
		expect(sent).toMatchObject({ givenName: "Rita", familyName: "Costa", phone: "912345678" });
		expect(sent).not.toHaveProperty("complete");
		expect(mocks.setProfile).toHaveBeenCalled();
		expect(await screen.findByText("Modalidades que treino")).toBeInTheDocument();
	});

	it("goes through the qualifications and finishes on the last step, marking the profile complete", async () => {
		show();
		await fillRequired();
		await next();
		await screen.findByText("Modalidades que treino");

		await userEvent.click(screen.getByRole("button", { name: "Futsal" }));
		await next();
		await screen.findByText(/mais tarde, no seu perfil/);
		await userEvent.click(screen.getByRole("button", { name: "Concluir" }));

		await waitFor(() => expect(mocks.updateMyProfile).toHaveBeenCalledTimes(3));
		expect(mocks.updateMyProfile.mock.calls[1][0]).toMatchObject({ sports: ["Futsal"] });
		expect(mocks.updateMyProfile.mock.calls[2][0]).toMatchObject({ complete: true });
		expect(await screen.findByText("Painel")).toBeInTheDocument();
	});

	it("lets the coach go back and keeps what they typed", async () => {
		show();
		await fillRequired();
		await next();
		await screen.findByText("Modalidades que treino");

		await userEvent.click(screen.getByRole("button", { name: "Voltar" }));

		expect(screen.getByLabelText(/Telemóvel/)).toHaveValue("912345678");
	});

	it("shows why saving failed and stays on the step", async () => {
		mocks.updateMyProfile.mockRejectedValue(new Error("Faltam dados"));
		show();
		await fillRequired();

		await next();

		expect(await screen.findByRole("alert")).toHaveTextContent("Faltam dados");
		expect(screen.getByLabelText(/Telemóvel/)).toBeInTheDocument();
		expect(mocks.setProfile).not.toHaveBeenCalled();
	});

	it("sends a coach whose profile is already complete to the panel", () => {
		mocks.profile = profile({ profileComplete: true });

		show();

		expect(screen.getByText("Painel")).toBeInTheDocument();
	});

	it("sends an account with no profile to the panel, which explains it", () => {
		mocks.profile = null;

		show();

		expect(screen.getByText("Painel")).toBeInTheDocument();
	});
});
