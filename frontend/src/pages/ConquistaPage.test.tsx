import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ConquistaTitle } from "@/features/conquistas/conquistas";
import { ConquistaPage } from "./ConquistaPage";

const { TITLE, PREVIOUS } = vi.hoisted(() => {
	const base = {
		sport: "futsal",
		tier: "title",
		honour: "Campeão distrital",
	} as const;
	return {
		TITLE: {
			...base,
			name: "Campeão Distrital de Júniores",
			season: "2024/2025",
			ageGroup: "Júniores",
			slug: "juniores-2024-2025",
			summary: "Uma época invencível.",
			squad: ["Ana Silva", "Rui Costa"],
			staff: ["João Lima"],
		},
		PREVIOUS: {
			...base,
			name: "Campeão Distrital de Iniciados",
			season: "2017/2018",
			ageGroup: "Iniciados",
			slug: "iniciados-2017-2018",
		},
	} satisfies Record<string, ConquistaTitle>;
});

vi.mock("@/features/conquistas/conquistas", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/features/conquistas/conquistas")>()),
	findTitle: (slug?: string) => (slug === TITLE.slug ? TITLE : undefined),
	neighbouringTitles: () => ({ previous: PREVIOUS }),
}));

afterEach(() => {
	cleanup();
	document.title = "";
});

function renderAt(slug: string) {
	return render(
		<MemoryRouter initialEntries={[`/modalidades/conquistas/${slug}`]}>
			<Routes>
				<Route path="modalidades/conquistas/:slug" element={<ConquistaPage />} />
			</Routes>
		</MemoryRouter>,
	);
}

describe("ConquistaPage", () => {
	it("shows the title with who won it", () => {
		renderAt(TITLE.slug);

		expect(
			screen.getByRole("heading", { level: 1, name: "Campeão Distrital de Júniores" }),
		).toBeInTheDocument();
		expect(screen.getByText("Uma época invencível.")).toBeInTheDocument();
		expect(screen.getByText("Ana Silva")).toBeInTheDocument();
		expect(screen.getByText("João Lima")).toBeInTheDocument();
		expect(document.title).toBe("Campeão Distrital de Júniores - ADCCA");
	});

	it("leaves out what the club has not sent", () => {
		renderAt(TITLE.slug);

		expect(screen.queryByRole("heading", { name: "Fotografias" })).toBeNull();
		expect(screen.queryByRole("img", { name: /equipa/i })).toBeNull();
	});

	it("does not link the banner to the page it is on", () => {
		renderAt(TITLE.slug);

		expect(screen.queryByRole("link", { name: /2024\/2025/ })).toBeNull();
	});

	it("links to the title before it", () => {
		renderAt(TITLE.slug);

		expect(
			screen.getByRole("link", { name: "Título anterior: Iniciados 2017/2018" }),
		).toHaveAttribute("href", "/modalidades/conquistas/iniciados-2017-2018");
	});

	it("shows the not found page for an unknown title", () => {
		renderAt("nada");

		expect(screen.getByRole("link", { name: "Horários" })).toBeInTheDocument();
		expect(screen.queryByText("Ana Silva")).toBeNull();
	});
});
