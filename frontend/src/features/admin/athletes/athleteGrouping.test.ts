import { describe, expect, it } from "vitest";
import type { AthleteListItem } from "@/api/athletes";
import { groupAthletesBySport } from "./athleteGrouping";

function makeAthlete(overrides: Partial<AthleteListItem>): AthleteListItem {
	return {
		id: "id",
		name: "Nome",
		birthDate: "2015-01-01",
		gender: "M",
		schoolYear: null,
		phone: null,
		isCaldinhasStudent: false,
		parentName: "EE",
		parentEmail: "ee@example.com",
		enrollmentCount: 1,
		activeSports: [],
		siblingCount: 0,
		futsalLevel: null,
		totalMonthlyFee: null,
		status: "ACTIVE",
		...overrides,
	};
}

describe("groupAthletesBySport", () => {
	it("groups athletes by sport", () => {
		const athletes = [
			makeAthlete({ id: "1", name: "Ana", activeSports: ["Futsal"] }),
			makeAthlete({ id: "2", name: "Bruno", activeSports: ["Andebol"] }),
		];
		const groups = groupAthletesBySport(athletes, "fotos");
		expect(groups).toHaveLength(2);
		expect(groups.map((g) => g.key)).toEqual(["Andebol", "Futsal"]);
	});

	it("places an athlete in multiple groups when enrolled in multiple sports", () => {
		const athletes = [makeAthlete({ id: "1", name: "Ana", activeSports: ["Futsal", "Andebol"] })];
		const groups = groupAthletesBySport(athletes, "fotos");
		expect(groups).toHaveLength(2);
		expect(groups.every((g) => g.items.some((a) => a.id === "1"))).toBe(true);
	});

	it("sorts groups alphabetically by sport", () => {
		const athletes = [
			makeAthlete({ id: "1", name: "Ana", activeSports: ["Xadrez"] }),
			makeAthlete({ id: "2", name: "Bruno", activeSports: ["Andebol"] }),
			makeAthlete({ id: "3", name: "Carla", activeSports: ["Futsal"] }),
		];
		const groups = groupAthletesBySport(athletes, "fotos");
		expect(groups.map((g) => g.key)).toEqual(["Andebol", "Futsal", "Xadrez"]);
	});

	it("sorts athletes alphabetically by name within each group", () => {
		const athletes = [
			makeAthlete({ id: "1", name: "Carla", activeSports: ["Futsal"] }),
			makeAthlete({ id: "2", name: "Ana", activeSports: ["Futsal"] }),
			makeAthlete({ id: "3", name: "Bruno", activeSports: ["Futsal"] }),
		];
		const groups = groupAthletesBySport(athletes, "fotos");
		expect(groups[0]?.items.map((a) => a.id)).toEqual(["2", "3", "1"]);
	});

	it("includes count and zip name in the group label", () => {
		const athletes = [
			makeAthlete({ id: "1", name: "Ana", activeSports: ["Futsal"] }),
			makeAthlete({ id: "2", name: "Bruno", activeSports: ["Futsal"] }),
		];
		const groups = groupAthletesBySport(athletes, "fotos");
		expect(groups[0]?.label).toBe("Futsal (2)");
		expect(groups[0]?.zipName).toBe("fotos_futsal.zip");
	});

	it("returns an empty array when no athletes have active sports", () => {
		const groups = groupAthletesBySport([], "fotos");
		expect(groups).toEqual([]);
	});
});
