import { describe, expect, it } from "vitest";
import type { FeriasDesportivasEdition } from "@/api/feriasDesportivas";
import { featuredEdition, formatEditionRange, posterTitle, programmeDays } from "./posterContent";

function edition(over: Partial<FeriasDesportivasEdition>): FeriasDesportivasEdition {
	return {
		id: "e1",
		type: "CHRISTMAS",
		isOpen: true,
		posterUrl: "https://files.example/natal.jpg",
		startDate: "2026-12-16",
		endDate: "2026-12-18",
		dailyPrograms: [],
		...over,
	} as FeriasDesportivasEdition;
}

describe("featuredEdition", () => {
	it("picks the open edition with a poster that starts first", () => {
		const later = edition({ id: "later", startDate: "2027-03-29" });
		const sooner = edition({ id: "sooner", startDate: "2026-12-16" });
		const closed = edition({ id: "closed", isOpen: false, startDate: "2026-09-01" });
		const noPoster = edition({ id: "none", posterUrl: null, startDate: "2026-10-01" });
		expect(featuredEdition([later, closed, noPoster, sooner])?.id).toBe("sooner");
	});

	it("is null when no open edition has a poster", () => {
		expect(featuredEdition([edition({ posterUrl: null })])).toBeNull();
	});
});

describe("posterTitle and formatEditionRange", () => {
	it("names the edition by its type", () => {
		expect(posterTitle({ type: "CHRISTMAS" })).toBe("Férias de Natal");
		expect(posterTitle({ type: "EASTER" })).toBe("Férias da Páscoa");
	});

	it("writes the month once when it does not change", () => {
		expect(formatEditionRange("2026-12-16", "2026-12-18")).toBe("16 a 18 de dezembro");
		expect(formatEditionRange("2027-06-29", "2027-07-03")).toBe("29 de junho a 3 de julho");
	});
});

describe("programmeDays", () => {
	it("lists the days that have a programme as 'Quarta, 16'", () => {
		const days = programmeDays({
			dailyPrograms: [
				{ id: "2", date: "2026-12-17", programName: "Piscina", closed: false },
				{ id: "1", date: "2026-12-16", programName: "Patinagem", closed: false },
				{ id: "3", date: "2026-12-18", programName: null, closed: false },
			],
		});
		expect(days.map((d) => [d.label, d.programName])).toEqual([
			["Quarta, 16", "Patinagem"],
			["Quinta, 17", "Piscina"],
		]);
	});

	it("leaves out a day the club closed, though its programme was already written", () => {
		const days = programmeDays({
			dailyPrograms: [
				{ id: "1", date: "2026-12-16", programName: "Patinagem", closed: false },
				{ id: "2", date: "2026-12-17", programName: "Piscina", closed: true },
			],
		});
		expect(days.map((d) => d.label)).toEqual(["Quarta, 16"]);
	});

	it("leaves the programme out when there are more than five days", () => {
		const dailyPrograms = [6, 7, 8, 9, 10, 13].map((day, i) => ({
			id: String(i),
			date: `2027-07-${String(day).padStart(2, "0")}`,
			programName: "Atividade",
			closed: false,
		}));
		expect(programmeDays({ dailyPrograms })).toEqual([]);
	});
});
