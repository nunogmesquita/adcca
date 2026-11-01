import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Referencial } from "@/api/coachReferencial";
import { ReferencialPage } from "./ReferencialPage";

const api = vi.hoisted(() => ({ fetchReferencial: vi.fn() }));
vi.mock("@/api/coachReferencial", async (original) => ({
	...(await original<typeof import("@/api/coachReferencial")>()),
	...api,
}));

const referencial: Referencial = {
	moments: [{ code: "M", name: "Organização ofensiva" }],
	principles: [
		{
			code: "CO",
			name: "Cobertura ofensiva",
			side: "OFFENSIVE",
			nivel: "BASICO",
			fundamentos: ["F1"],
		},
		{
			code: "MO",
			name: "Mobilidade no espaço",
			side: "OFFENSIVE",
			nivel: "INTERMEDIARIO",
			fundamentos: ["F1", "F2"],
		},
		{ code: "CD", name: "Contenção", side: "DEFENSIVE", nivel: "BASICO", fundamentos: ["F3"] },
	],
	fundamentos: [
		{ code: "F1", name: "Jogar sem bola", detail: "Desmarcação apoio/rutura", side: "OFFENSIVE" },
		{ code: "F2", name: "Bloqueios", detail: null, side: "OFFENSIVE" },
		{ code: "F3", name: "Retorno", detail: null, side: "DEFENSIVE" },
	],
	actions: [
		{ code: "A1", name: "Passe", grouping: "INDIVIDUAL_OFFENSIVE" },
		{ code: "A2", name: "Dobras", grouping: "COLLECTIVE_DEFENSIVE" },
	],
};

function show() {
	render(
		<MemoryRouter>
			<ReferencialPage />
		</MemoryRouter>,
	);
}

afterEach(() => {
	cleanup();
	api.fetchReferencial.mockReset();
});

describe("ReferencialPage", () => {
	it("marks which principles each fundamento serves, attack and defence apart", async () => {
		api.fetchReferencial.mockResolvedValue(referencial);
		show();
		const row = (await screen.findByRole("rowheader", { name: /Jogar sem bola/ })).closest("tr");
		expect(row).not.toBeNull();
		expect(within(row as HTMLElement).getAllByRole("img")).toHaveLength(2);
		const blocks = screen.getByRole("rowheader", { name: "Bloqueios" }).closest("tr");
		expect(
			within(blocks as HTMLElement).getByRole("img", { name: "Serve Mobilidade no espaço" }),
		).toBeInTheDocument();
		expect(screen.getByRole("heading", { name: "Ofensivos" })).toBeInTheDocument();
		expect(screen.getByRole("heading", { name: "Defensivos" })).toBeInTheDocument();
	});

	it("shows from which level each principle is taught", async () => {
		api.fetchReferencial.mockResolvedValue(referencial);
		show();
		expect(
			await screen.findByRole("columnheader", { name: /Mobilidade no espaço/ }),
		).toHaveTextContent("Intermediário");
	});

	it("lists the actions by family", async () => {
		api.fetchReferencial.mockResolvedValue(referencial);
		show();
		expect(await screen.findByText("Passe")).toBeInTheDocument();
		expect(screen.getByRole("heading", { name: "Coletivas defensivas" })).toBeInTheDocument();
	});

	it("shows why it could not load", async () => {
		api.fetchReferencial.mockRejectedValue(new Error("Sem ligação"));
		show();
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
	});
});
