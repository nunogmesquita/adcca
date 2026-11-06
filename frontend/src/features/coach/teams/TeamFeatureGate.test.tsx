import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { PanelBaseProvider } from "@/contexts/ReadOnlyContext";
import { TeamProvider } from "./TeamContext";
import { FullFeatureGate, TeamHomeRedirect } from "./TeamFeatureGate";

afterEach(cleanup);

function show(sport: string, path: string) {
	render(
		<MemoryRouter initialEntries={[path]}>
			<PanelBaseProvider base="/treinador">
				<TeamProvider value={{ teamId: "t1", teamName: "Equipa", sport, level: "Sub-10" }}>
					<Routes>
						<Route path="/treinador/equipas/t1">
							<Route index element={<TeamHomeRedirect />} />
							<Route path="calendario" element={<p>Calendário</p>} />
							<Route path="plantel" element={<p>Plantel</p>} />
							<Route element={<FullFeatureGate />}>
								<Route path="fisico" element={<p>Físico</p>} />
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
