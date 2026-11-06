import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { PanelBaseProvider } from "@/contexts/ReadOnlyContext";
import { type TeamContextValue, TeamProvider } from "./TeamContext";
import { AgeRulesGate, FullFeatureGate, TeamHomeRedirect } from "./TeamFeatureGate";

afterEach(cleanup);

function show(sport: string, path: string, ageRules?: TeamContextValue["ageRules"]) {
	render(
		<MemoryRouter initialEntries={[path]}>
			<PanelBaseProvider base="/treinador">
				<TeamProvider
					value={{ teamId: "t1", teamName: "Equipa", sport, level: "Sub-10", ageRules }}
				>
					<Routes>
						<Route path="/treinador/equipas/t1">
							<Route index element={<TeamHomeRedirect />} />
							<Route path="calendario" element={<p>Calendário</p>} />
							<Route path="plantel" element={<p>Plantel</p>} />
							<Route element={<FullFeatureGate />}>
								<Route path="fisico" element={<p>Físico</p>} />
								<Route element={<AgeRulesGate />}>
									<Route path="aquecimento" element={<p>Aquecimento</p>} />
								</Route>
							</Route>
						</Route>
					</Routes>
				</TeamProvider>
			</PanelBaseProvider>
		</MemoryRouter>,
	);
}

describe("TeamHomeRedirect", () => {
	it("opens the roster of a futsal team", () => {
		show("Futsal", "/treinador/equipas/t1");
		expect(screen.getByText("Plantel")).toBeInTheDocument();
	});

	it("opens the calendar of a team of a simple sport", () => {
		show("Xadrez", "/treinador/equipas/t1");
		expect(screen.getByText("Calendário")).toBeInTheDocument();
	});
});

describe("FullFeatureGate", () => {
	it("lets a futsal team into the physical page", () => {
		show("Futsal", "/treinador/equipas/t1/fisico");
		expect(screen.getByText("Físico")).toBeInTheDocument();
	});

	it("sends a team of a simple sport back to its calendar", () => {
		show("Ginástica", "/treinador/equipas/t1/fisico");
		expect(screen.getByText("Calendário")).toBeInTheDocument();
		expect(screen.queryByText("Físico")).toBeNull();
	});
});

describe("AgeRulesGate", () => {
	it("sends a volleyball team, which has no futsal age rules, from the warm-up to its roster", () => {
		show("Voleibol", "/treinador/equipas/t1/aquecimento");
		expect(screen.getByText("Plantel")).toBeInTheDocument();
	});

	it("opens the warm-up of a team with age rules", () => {
		show(
			"Futsal",
			"/treinador/equipas/t1/aquecimento",
			{} as NonNullable<TeamContextValue["ageRules"]>,
		);
		expect(screen.getByText("Aquecimento")).toBeInTheDocument();
	});
});
