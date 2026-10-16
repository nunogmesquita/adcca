import { act, cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CoachProfile } from "@/api/coachProfile";
import { ApiError } from "@/api/http";
import { CoachProfileProvider, useCoachProfile } from "./CoachProfileContext";
import { ProfileGate, WELCOME_PATH } from "./ProfileGate";

const api = vi.hoisted(() => ({ fetchMyProfile: vi.fn() }));

vi.mock("@/api/coachProfile", () => api);

function profile(overrides: Partial<CoachProfile> = {}): CoachProfile {
	return { id: "c1", givenName: "Rita", profileComplete: true, ...overrides } as CoachProfile;
}

function Probe() {
	const { status, profile: p, error, setProfile, reload } = useCoachProfile();
	return (
		<div>
			<p>{`status: ${status}`}</p>
			<p>{`name: ${p?.givenName ?? "none"}`}</p>
			<p>{`error: ${error ?? "none"}`}</p>
			<button type="button" onClick={() => setProfile(profile({ givenName: "Outra" }))}>
				set
			</button>
			<button type="button" onClick={() => reload()}>
				reload
			</button>
		</div>
	);
}

function showGate(path = "/treinador") {
	return render(
		<MemoryRouter initialEntries={[path]}>
			<CoachProfileProvider>
				<Routes>
					<Route element={<ProfileGate />}>
						<Route path="/treinador" element={<p>Painel</p>} />
						<Route path="/treinador/equipas" element={<p>Equipas</p>} />
						<Route path={WELCOME_PATH} element={<p>Boas-vindas</p>} />
					</Route>
				</Routes>
			</CoachProfileProvider>
		</MemoryRouter>,
	);
}

beforeEach(() => {
	api.fetchMyProfile.mockReset();
});

afterEach(() => {
	cleanup();
});

describe("CoachProfileProvider", () => {
	it("loads the profile once and shares it", async () => {
		api.fetchMyProfile.mockResolvedValue(profile());

		render(
			<CoachProfileProvider>
				<Probe />
			</CoachProfileProvider>,
		);

		expect(screen.getByText("status: loading")).toBeInTheDocument();
		expect(await screen.findByText("status: ready")).toBeInTheDocument();
		expect(screen.getByText("name: Rita")).toBeInTheDocument();
		expect(api.fetchMyProfile).toHaveBeenCalledTimes(1);
	});

	it("tells an account without a coach record apart from a failure", async () => {
		api.fetchMyProfile.mockRejectedValue(new ApiError("Nenhum treinador", 403, "NOT_A_COACH"));

		render(
			<CoachProfileProvider>
				<Probe />
			</CoachProfileProvider>,
		);

		expect(await screen.findByText("status: not-a-coach")).toBeInTheDocument();
		expect(screen.getByText("error: none")).toBeInTheDocument();
	});

	it("keeps the server's message on any other failure", async () => {
		api.fetchMyProfile.mockRejectedValue(new ApiError("Sem ligação", 500));

		render(
			<CoachProfileProvider>
				<Probe />
			</CoachProfileProvider>,
		);

		expect(await screen.findByText("status: error")).toBeInTheDocument();
		expect(screen.getByText("error: Sem ligação")).toBeInTheDocument();
	});

	it("replaces the profile after a save and fetches it again on request", async () => {
		api.fetchMyProfile.mockResolvedValue(profile());
		render(
			<CoachProfileProvider>
				<Probe />
			</CoachProfileProvider>,
		);
		await screen.findByText("name: Rita");

		await act(async () => screen.getByRole("button", { name: "set" }).click());
		expect(screen.getByText("name: Outra")).toBeInTheDocument();

		api.fetchMyProfile.mockResolvedValue(profile({ givenName: "Servidor" }));
		await act(async () => screen.getByRole("button", { name: "reload" }).click());
		expect(screen.getByText("name: Servidor")).toBeInTheDocument();
	});

	it("must be used inside the provider", () => {
		const spy = vi.spyOn(console, "error").mockImplementation(() => {});

		expect(() => render(<Probe />)).toThrow("CoachProfileProvider");

		spy.mockRestore();
	});
});

describe("ProfileGate", () => {
	it("waits for the profile before showing anything", () => {
		api.fetchMyProfile.mockReturnValue(new Promise(() => {}));

		showGate();

		expect(screen.getByText("A carregar...")).toBeInTheDocument();
		expect(screen.queryByText("Painel")).toBeNull();
	});

	it("shows the panel to a coach whose profile is complete", async () => {
		api.fetchMyProfile.mockResolvedValue(profile());

		showGate();

		expect(await screen.findByText("Painel")).toBeInTheDocument();
	});

	it("sends a coach with an incomplete profile to the welcome steps, from any page", async () => {
		api.fetchMyProfile.mockResolvedValue(profile({ profileComplete: false }));

		showGate("/treinador/equipas");

		expect(await screen.findByText("Boas-vindas")).toBeInTheDocument();
		expect(screen.queryByText("Equipas")).toBeNull();
	});

	it("does not loop on the welcome page itself", async () => {
		api.fetchMyProfile.mockResolvedValue(profile({ profileComplete: false }));

		showGate(WELCOME_PATH);

		expect(await screen.findByText("Boas-vindas")).toBeInTheDocument();
	});

	it("lets an account without a coach record through to the page that explains it", async () => {
		api.fetchMyProfile.mockRejectedValue(new ApiError("Nenhum treinador", 403, "NOT_A_COACH"));

		showGate();

		expect(await screen.findByText("Painel")).toBeInTheDocument();
	});

	it("does not lock a coach out when the profile cannot be loaded", async () => {
		api.fetchMyProfile.mockRejectedValue(new ApiError("Sem ligação", 500));

		showGate();

		expect(await screen.findByText("Painel")).toBeInTheDocument();
	});
});
