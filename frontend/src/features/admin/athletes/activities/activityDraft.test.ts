import { describe, expect, it } from "vitest";
import { defaultTeamIds, heldTeams, levelFor, levelOptions, teamsToOffer } from "./activityDraft";
import { activity, choice, choices, team } from "./activityFixtures";

const futsal = activity();
const [infantis, iniciados] = choices().activities;

describe("levelOptions", () => {
	it("says which levels are played up in, full, waiting or already taken", () => {
		// Given
		const offered = choices({
			activities: [
				choice(),
				choice({
					activityId: "b",
					level: "Iniciados",
					enrolled: false,
					playsUp: true,
					places: "WAITLIST",
				}),
				choice({ activityId: "c", level: "Juvenis", enrolled: false, places: "BLOCK" }),
				choice({ activityId: "d", level: "Juniores", enrolled: false }),
			],
		});

		// When / Then
		expect(levelOptions(offered, "Futsal", null)).toEqual([
			{ value: "futsal-infantis", label: "Infantis (já tem)", disabled: true },
			{ value: "b", label: "Iniciados (joga acima, lista de espera)", disabled: false },
			{ value: "c", label: "Juvenis (cheio)", disabled: true },
			{ value: "d", label: "Juniores", disabled: false },
		]);
	});

	it("keeps the level of the activity being changed to pick, even when it is full", () => {
		const full = choices({ activities: [choice({ places: "BLOCK" })] });

		expect(levelOptions(full, "Futsal", futsal)).toEqual([
			{ value: "futsal-infantis", label: "Infantis", disabled: false },
		]);
	});
});

describe("levelFor", () => {
	it("picks the athlete's own level of a sport, not one played up in", () => {
		expect(levelFor(choices(), "Voleibol", null)).toBe("voleibol-infantis");
	});

	it("leaves it to the admin when their own level is taken or full", () => {
		expect(levelFor(choices(), "Futsal", null)).toBe("");
	});

	it("goes back to the activity being changed with its sport", () => {
		expect(levelFor(choices(), "Futsal", futsal)).toBe("futsal-infantis");
	});
});

describe("teamsToOffer", () => {
	it("leaves out the teams the athlete has through another activity", () => {
		// Given: Infantis A is through futsal-infantis, and a second futsal is being added
		const offered = teamsToOffer(choices(), "Futsal", [futsal], []);

		// Then
		expect(offered.map((t) => t.name)).toEqual(["Infantis B", "Iniciados"]);
	});

	it("offers the teams of the activity being changed", () => {
		const offered = teamsToOffer(choices(), "Futsal", [futsal], heldTeams(futsal, [futsal]));

		expect(offered.map((t) => t.name)).toEqual(["Infantis A", "Infantis B", "Iniciados"]);
	});
});

describe("defaultTeamIds", () => {
	const held = heldTeams(futsal, [futsal]);

	it("keeps the athlete's teams while the activity stays the same", () => {
		expect(defaultTeamIds(infantis, futsal, held)).toEqual(["team-infantis-a"]);
	});

	it("swaps the teams of the level left for the one a new athlete goes to", () => {
		expect(defaultTeamIds(iniciados, futsal, held)).toEqual(["team-iniciados"]);
	});

	it("keeps a team already played up in instead of adding the usual one", () => {
		// Given: he also plays for a second team of Iniciados
		const both = activity({
			teams: [team(), team({ teamId: "team-iniciados-b", level: "Iniciados", playsUp: true })],
		});

		// Then
		expect(defaultTeamIds(iniciados, both, heldTeams(both, [both]))).toEqual(["team-iniciados-b"]);
	});

	it("starts from the teams of what a waiting activity is to replace", () => {
		// Given
		const waiting = activity({
			enrollmentId: "enr-wait",
			activityId: "futsal-juvenis",
			level: "Juvenis",
			status: "WAITLISTED",
			teams: [],
			replaces: [{ enrollmentId: "enr-futsal", sport: "Futsal", level: "Infantis" }],
		});

		// When
		const kept = heldTeams(waiting, [futsal, waiting]);

		// Then
		expect(kept.map((h) => h.team.name)).toEqual(["Infantis A"]);
		expect(defaultTeamIds(iniciados, waiting, kept)).toEqual(["team-iniciados"]);
	});
});
