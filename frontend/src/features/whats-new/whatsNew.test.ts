import { describe, expect, it } from "vitest";
import type { WhatsNewEntry } from "./entries";
import { entriesFor, unreadEntries } from "./whatsNew";

const entry = (id: number, over: Partial<WhatsNewEntry> = {}): WhatsNewEntry => ({
	id,
	date: "2026-12-01",
	portal: "COACH",
	title: `Novidade ${id}`,
	text: "Texto.",
	...over,
});
const ids = (entries: readonly WhatsNewEntry[]) => entries.map((e) => e.id);

describe("entriesFor", () => {
	it("keeps each portal to its own entries, newest first", () => {
		const all = [entry(1), entry(2, { portal: "ADMIN" }), entry(3), entry(4, { portal: "PARENT" })];

		expect(ids(entriesFor(all, { portal: "COACH", sports: [] }))).toEqual([3, 1]);
		expect(ids(entriesFor(all, { portal: "ADMIN" }))).toEqual([2]);
		expect(ids(entriesFor(all, { portal: "PARENT", mainGuardian: true }))).toEqual([4]);
	});

	it("shows a coach the entries of any of their sports and the ones for everyone", () => {
		const all = [entry(1, { sports: ["Futsal"] }), entry(2, { sports: ["Xadrez"] }), entry(3)];

		expect(ids(entriesFor(all, { portal: "COACH", sports: ["Xadrez"] }))).toEqual([3, 2]);
		expect(ids(entriesFor(all, { portal: "COACH", sports: ["Xadrez", "Futsal"] }))).toEqual([
			3, 2, 1,
		]);
	});

	it("shows every sport to someone with none: a new coach, or an admin who does not coach", () => {
		const all = [entry(1, { sports: ["Futsal"] }), entry(2, { sports: ["Xadrez"] })];

		expect(ids(entriesFor(all, { portal: "COACH", sports: [] }))).toEqual([2, 1]);
	});

	it("keeps what only the main guardian can do from a co-guardian", () => {
		const all = [
			entry(1, { portal: "PARENT" }),
			entry(2, { portal: "PARENT", mainGuardianOnly: true }),
		];

		expect(ids(entriesFor(all, { portal: "PARENT", mainGuardian: false }))).toEqual([1]);
		expect(ids(entriesFor(all, { portal: "PARENT", mainGuardian: true }))).toEqual([2, 1]);
	});

	it("keeps the ten latest", () => {
		const all = Array.from({ length: 12 }, (_, i) => entry(i + 1));

		expect(ids(entriesFor(all, { portal: "COACH", sports: [] }))).toEqual([
			12, 11, 10, 9, 8, 7, 6, 5, 4, 3,
		]);
	});

	it("drops only the link to a page the person does not have", () => {
		const link = (to: string) => ({ label: "Abrir", to });
		const all = [
			entry(1, { link: link("/treinador/biblioteca/jogadas") }),
			entry(2, { link: link("/treinador/equipas") }),
		];

		const [teams, moves] = entriesFor(all, {
			portal: "COACH",
			sports: [],
			closedPages: ["/treinador/biblioteca"],
		});

		expect(teams!.link?.to).toBe("/treinador/equipas");
		expect(moves!.title).toBe("Novidade 1");
		expect(moves!.link).toBeUndefined();
	});
});

describe("unreadEntries", () => {
	const today = new Date(2026, 11, 25, 15, 30);

	it("are the ones after the last read", () => {
		expect(ids(unreadEntries([entry(3), entry(2), entry(1)], 1, today))).toEqual([3, 2]);
	});

	it("stop being new after 60 days, the clocks changing in between or not", () => {
		const sixty = entry(2, { date: "2026-10-26" });
		const acrossClocks = entry(1, { date: "2026-10-24" });

		expect(ids(unreadEntries([sixty, acrossClocks], 0, today))).toEqual([2]);
		expect(ids(unreadEntries([acrossClocks], 0, new Date(2026, 11, 23)))).toEqual([1]);
	});

	it("are none while it is not known what was read", () => {
		expect(unreadEntries([entry(1)], null, today)).toEqual([]);
	});
});
