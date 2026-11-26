import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { FeriasPosterFeature } from "./FeriasPosterFeature";
import { FeriasPosterStrip } from "./FeriasPosterStrip";

const edition = {
	id: "e1",
	type: "CHRISTMAS",
	isOpen: true,
	posterUrl: "https://files.example/natal.jpg",
	startDate: "2026-12-16",
	endDate: "2026-12-18",
	maxCapacity: 25,
	enrollmentCount: 4,
	pricePerDayAthlete: 15,
	pricePerDayNonAthlete: 20,
	dailyPrograms: [{ id: "1", date: "2026-12-16", programName: "Patinagem" }],
} as unknown as FeriasDesportivasEdition;

function renderIn(ui: React.ReactNode) {
	return render(<MemoryRouter>{ui}</MemoryRouter>);
}

describe("FeriasPosterFeature", () => {
	afterEach(cleanup);

	it("shows the poster, the dates, the programme and a link to sign up on navy", () => {
		renderIn(<FeriasPosterFeature edition={edition} tone="navy" />);
		expect(screen.getByRole("heading", { name: "Férias de Natal" })).toBeTruthy();
		expect(screen.getByText("16 a 18 de dezembro")).toBeTruthy();
		expect(screen.getByText("Patinagem")).toBeTruthy();
		const poster = screen.getByAltText("Cartaz das Férias de Natal") as HTMLImageElement;
		expect(poster.src).toBe("https://files.example/natal.jpg");
		expect(screen.getByRole("link", { name: "Inscrever" }).getAttribute("href")).toBe(
			"/inscricoes/ferias-desportivas",
		);
	});

	it("shows ages, price and places instead of the programme on light", () => {
		renderIn(<FeriasPosterFeature edition={edition} tone="light" />);
		expect(screen.getByText("6 a 13 anos")).toBeTruthy();
		expect(screen.getByText(/Desde 15,00\s€ por dia/)).toBeTruthy();
		expect(screen.getByText("21 de 25")).toBeTruthy();
		expect(screen.queryByText("Patinagem")).toBeNull();
	});

	it("opens the poster whole", async () => {
		renderIn(<FeriasPosterFeature edition={edition} tone="navy" />);
		await userEvent.click(screen.getByRole("button", { name: "Ver cartaz inteiro" }));
		expect(screen.getAllByAltText("Cartaz das Férias de Natal").length).toBeGreaterThan(1);
	});
});

describe("FeriasPosterStrip", () => {
	afterEach(cleanup);

	it("shows a thumbnail with what and when, and opens the poster whole", async () => {
		renderIn(<FeriasPosterStrip edition={edition} />);
		expect(screen.getByText("16 a 18 de dezembro, dos 6 aos 13 anos")).toBeTruthy();
		await userEvent.click(screen.getByRole("button", { name: "Ver cartaz" }));
		expect(screen.getAllByAltText("Cartaz das Férias de Natal").length).toBeGreaterThan(1);
	});
});
