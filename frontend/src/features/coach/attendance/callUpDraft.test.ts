import { describe, expect, it } from "vitest";
import type { CallUp, CallUpPlayer } from "@/api/coachGames";
import {
	addGuest,
	callAll,
	calledCount,
	copyFrom,
	isDirty,
	maxOf,
	overMax,
	toDraft,
	toggle,
	toInput,
} from "./callUpDraft";

const player = (id: string, overrides: Partial<CallUpPlayer> = {}): CallUpPlayer => ({
	athleteId: id,
	name: id,
	jerseyNumber: 1,
	position: null,
	birthYear: 2013,
	guest: false,
	called: false,
	injured: false,
	...overrides,
});

const callUp = (players: CallUpPlayer[], overrides: Partial<CallUp> = {}): CallUp => ({
	eventId: "g1",
	version: null,
	maxPlayers: 14,
	meetingTime: null,
	meetingPlace: null,
	kit: null,
	notes: null,
	players,
	...overrides,
});

const clock = (instant: string) => instant.slice(11, 16);

describe("callUpDraft", () => {
	it("starts from the saved call-up, with the meeting time as Lisbon clock time", () => {
		const draft = toDraft(
			callUp([player("a")], { meetingTime: "2026-10-17T08:00:00Z", meetingPlace: "Pavilhão" }),
			clock,
		);
		expect(draft).toMatchObject({
			maxPlayers: "14",
			meetingTime: "08:00",
			meetingPlace: "Pavilhão",
		});
	});

	it("calls an athlete up and takes them off again", () => {
		const draft = toDraft(callUp([player("a"), player("b")]), clock);
		const on = toggle(draft, "a");
		expect(calledCount(on)).toBe(1);
		expect(calledCount(toggle(on, "a"))).toBe(0);
	});

	it("calls up an injured athlete when the coach picks them", () => {
		const draft = toDraft(callUp([player("a", { injured: true })]), clock);
		expect(calledCount(toggle(draft, "a"))).toBe(1);
	});

	it("calls up the whole squad at once, leaving the injured off", () => {
		const draft = toDraft(
			callUp([player("a"), player("b", { called: true }), player("c", { injured: true })]),
			clock,
		);
		const all = callAll(draft);
		expect(all.players.filter((p) => p.called).map((p) => p.athleteId)).toEqual(["a", "b"]);
	});

	it("takes a guest off the list altogether when they are removed", () => {
		const draft = addGuest(toDraft(callUp([player("a")]), clock), {
			athleteId: "g",
			name: "Visitante",
			birthYear: 2012,
		});
		expect(draft.players).toHaveLength(2);
		expect(toggle(draft, "g").players.map((p) => p.athleteId)).toEqual(["a"]);
		expect(addGuest(draft, { athleteId: "g", name: "x", birthYear: 1 }).players).toHaveLength(2);
	});

	it("warns, without blocking, when more than the maximum are called", () => {
		const players = Array.from({ length: 3 }, (_, i) => player(`p${i}`, { called: true }));
		const draft = { ...toDraft(callUp(players), clock), maxPlayers: "2" };
		expect(overMax(draft)).toBe(true);
		expect(overMax({ ...draft, maxPlayers: "3" })).toBe(false);
	});

	it("accepts a maximum between 1 and 30 only", () => {
		const draft = toDraft(callUp([]), clock);
		expect(maxOf({ ...draft, maxPlayers: "12" })).toBe(12);
		expect(maxOf({ ...draft, maxPlayers: "0" })).toBeNull();
		expect(maxOf({ ...draft, maxPlayers: "31" })).toBeNull();
		expect(maxOf({ ...draft, maxPlayers: "x" })).toBeNull();
	});

	it("sends only those called up, the version, and the meeting as an instant", () => {
		const draft = {
			...toDraft(
				callUp([
					player("a", { called: true }),
					player("b"),
					player("g", { guest: true, called: true }),
				]),
				clock,
			),
			meetingTime: "09:00",
			meetingPlace: " Pavilhão ",
			kit: "",
		};
		expect(toInput(draft, 3, (time) => `2026-10-17T${time}:00Z`)).toEqual({
			version: 3,
			maxPlayers: 14,
			meetingTime: "2026-10-17T09:00:00Z",
			meetingPlace: "Pavilhão",
			kit: null,
			notes: null,
			players: [
				{ athleteId: "a", guest: false },
				{ athleteId: "g", guest: true },
			],
		});
	});

	it("tells a change from the saved draft", () => {
		const draft = toDraft(callUp([player("a")]), clock);
		expect(isDirty(draft, draft)).toBe(false);
		expect(isDirty(toggle(draft, "a"), draft)).toBe(true);
	});

	it("copies another game's players, kit and meeting place, but never an injured player", () => {
		const here = toDraft(
			callUp([player("a"), player("b", { injured: true }), player("c", { called: true })], {
				meetingTime: "2026-10-17T08:00:00Z",
			}),
			clock,
		);
		const other = callUp(
			[
				player("a", { called: true }),
				player("b", { called: true }),
				player("c"),
				player("g", { guest: true, called: true }),
			],
			{ meetingPlace: "Pavilhão", kit: "Azul" },
		);
		const copied = copyFrom(here, other);
		expect(copied.players.filter((p) => p.called).map((p) => p.athleteId)).toEqual(["a", "g"]);
		expect(copied.meetingPlace).toBe("Pavilhão");
		expect(copied.kit).toBe("Azul");
		expect(copied.meetingTime).toBe("08:00");
	});
});
