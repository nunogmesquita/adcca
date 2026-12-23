import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Outlet, Route, Routes, useOutletContext } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { PanelBaseProvider } from "@/contexts/ReadOnlyContext";
import { type TeamContextValue, TeamProvider } from "./TeamContext";
import { ByTeamKind, FeatureGate, TeamHomeRedirect } from "./TeamFeatureGate";
import { featuresOfSport } from "./teamFeatures";

afterEach(cleanup);

/** Stands in for GameLayout: hands the game to its pages through the outlet context. */
function GameShell() {
	return <Outlet context={{ game: "e1" }} />;
}

function ContextReader() {
	const { game } = useOutletContext<{ game: string }>();
	return <p>Jogo {game}</p>;
}

function show(sport: string, path: string, features?: TeamContextValue["features"]) {
	render(
		<MemoryRouter initialEntries={[path]}>
			<PanelBaseProvider base="/treinador">
				<TeamProvider
					value={{ teamId: "t1", teamName: "Equipa", sport, level: "Sub-10", features }}
				>
					<Routes>
						<Route path="/treinador/equipas/t1">
							<Route index element={<TeamHomeRedirect />} />
							<Route path="planos" element={<p>Planos</p>} />
							<Route path="planos/microciclo" element={<p>Microciclo</p>} />
							<Route path="presencas" element={<p>Presenças</p>} />
							<Route
								path="dupla"
								element={
									<ByTeamKind full={<p>Página completa</p>} simple={<p>Página simples</p>} />
								}
							/>
							<Route element={<FeatureGate need={(f) => f.physical} />}>
								<Route path="fisico" element={<p>Físico</p>} />
							</Route>
							<Route element={<FeatureGate need={(f) => f.warmup} />}>
								<Route path="aquecimento" element={<p>Aquecimento</p>} />
							</Route>
							<Route path="jogos/e1" element={<GameShell />}>
								<Route path="convocatoria" element={<p>Convocatória</p>} />
								<Route element={<FeatureGate need={(f) => f.liveGame} inGame />}>
									<Route path="ao-vivo" element={<p>Ao vivo</p>} />
									<Route path="contexto" element={<ContextReader />} />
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
	it.each([
		["Futsal", "Microciclo"],
		["Voleibol", "Microciclo"],
		["Xadrez", "Presenças"],
	])("opens a %s team on %s", (sport, page) => {
		show(sport, "/treinador/equipas/t1");
		expect(screen.getByText(page)).toBeInTheDocument();
	});
});

describe("ByTeamKind", () => {
	it.each([
		["Futsal", "Página completa"],
		["Dança Criativa", "Página simples"],
	])("gives a %s team the %s", (sport, page) => {
		show(sport, "/treinador/equipas/t1/dupla");
		expect(screen.getByText(page)).toBeInTheDocument();
	});
});

describe("FeatureGate", () => {
	it("lets a futsal team into the physical page", () => {
		show("Futsal", "/treinador/equipas/t1/fisico");
		expect(screen.getByText("Físico")).toBeInTheDocument();
	});

	it("lets a volleyball team into the physical page", () => {
		show("Voleibol", "/treinador/equipas/t1/fisico");
		expect(screen.getByText("Físico")).toBeInTheDocument();
	});

	it("sends a team of a simple sport back to its attendance", () => {
		show("Ginástica", "/treinador/equipas/t1/fisico");
		expect(screen.getByText("Presenças")).toBeInTheDocument();
		expect(screen.queryByText("Físico")).toBeNull();
	});

	it("sends a volleyball team, which has no warm-up, from the warm-up to its plans", () => {
		show("Voleibol", "/treinador/equipas/t1/aquecimento");
		expect(screen.getByText("Planos")).toBeInTheDocument();
	});

	it("opens the warm-up of a team whose features have it", () => {
		show("Futsal", "/treinador/equipas/t1/aquecimento", {
			...featuresOfSport("Futsal"),
			warmup: true,
		});
		expect(screen.getByText("Aquecimento")).toBeInTheDocument();
	});

	it("sends a volleyball game from the live page to its call-up", () => {
		show("Voleibol", "/treinador/equipas/t1/jogos/e1/ao-vivo");
		expect(screen.getByText("Convocatória")).toBeInTheDocument();
	});

	it("opens the live page of a futsal game", () => {
		show("Futsal", "/treinador/equipas/t1/jogos/e1/ao-vivo");
		expect(screen.getByText("Ao vivo")).toBeInTheDocument();
	});

	it("keeps the game's outlet context for the page it opens", () => {
		show("Futsal", "/treinador/equipas/t1/jogos/e1/contexto");
		expect(screen.getByText("Jogo e1")).toBeInTheDocument();
	});
});
