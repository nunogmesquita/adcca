import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PanelBaseProvider } from "@/contexts/ReadOnlyContext";
import { FullCoachGate } from "./TeamFeatureGate";

const profile = vi.hoisted(() => ({ sports: ["Futsal"] as string[] }));

vi.mock("../profile/CoachProfileContext", () => ({
	useCoachProfile: () => ({ profile: { sports: profile.sports } }),
}));

afterEach(cleanup);

function open(path: string) {
	render(
		<MemoryRouter initialEntries={[path]}>
			<PanelBaseProvider base="/treinador">
				<Routes>
					<Route path="/treinador" element={<p>Painel</p>} />
					<Route element={<FullCoachGate />}>
						<Route path="/treinador/biblioteca" element={<p>Biblioteca</p>} />
					</Route>
				</Routes>
			</PanelBaseProvider>
		</MemoryRouter>,
	);
}

describe("FullCoachGate", () => {
	it("opens the library for a coach of a sport that plans trainings", () => {
		profile.sports = ["Futsal"];
		open("/treinador/biblioteca");
		expect(screen.getByText("Biblioteca")).toBeInTheDocument();
	});

	it("sends a coach of a simple sport back to the dashboard", () => {
		profile.sports = ["Xadrez"];
		open("/treinador/biblioteca");
		expect(screen.getByText("Painel")).toBeInTheDocument();
	});
});
