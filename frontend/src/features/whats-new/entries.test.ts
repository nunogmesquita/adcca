import { describe, expect, it } from "vitest";
import { WHATS_NEW, type WhatsNewEntry } from "./entries";
import { PORTAL_HOME } from "./whatsNew";

/** What is wrong with a list of entries, in words; empty when it can go live. */
function problems(entries: readonly WhatsNewEntry[]): string[] {
	return entries.flatMap((entry, index) => {
		const found: string[] = [];
		const older = entries[index + 1];
		if (!Number.isInteger(entry.id) || entry.id < 1) found.push("id is not a number from 1 up");
		if (older && older.id >= entry.id) found.push("ids do not go down");
		if (older && older.date > entry.date) found.push("dates do not go down");
		if (!/^\d{4}-\d{2}-\d{2}$/.test(entry.date)) found.push("date is not yyyy-mm-dd");
		if (!entry.title.trim() || !entry.text.trim()) found.push("title or text is empty");
		if ((entry.text.match(/[.!?](?=\s|$)/g) ?? []).length > 2) found.push("over two sentences");
		if (entry.sports && entry.portal !== "COACH") found.push("sports outside the coach portal");
		if (entry.mainGuardianOnly && entry.portal !== "PARENT")
			found.push("main guardian outside the parent portal");
		const to = entry.link?.to;
		if (to !== undefined) {
			const elsewhere = Object.entries(PORTAL_HOME).some(
				([portal, home]) => portal !== entry.portal && (to === home || to.startsWith(`${home}/`)),
			);
			if (!to.startsWith("/") || elsewhere) found.push("link leaves the portal");
		}
		return found.map((problem) => `#${entry.id}: ${problem}`);
	});
}

const entry = (over: Partial<WhatsNewEntry>): WhatsNewEntry => ({
	id: 1,
	date: "2026-12-25",
	portal: "COACH",
	title: "Título",
	text: "Uma frase. Outra frase.",
	...over,
});

describe("the entries that go live", () => {
	it("are all well formed", () => {
		expect(problems(WHATS_NEW)).toEqual([]);
	});

	it("would be refused when they are not", () => {
		expect(problems([entry({ id: 2 }), entry({ id: 2 })])).toEqual(["#2: ids do not go down"]);
		expect(problems([entry({ text: "Uma. Duas. Três." })])).toEqual(["#1: over two sentences"]);
		expect(problems([entry({ link: { label: "Ver", to: "/admin/jogos" } })])).toEqual([
			"#1: link leaves the portal",
		]);
		expect(problems([entry({ portal: "ADMIN", sports: ["Futsal"] })])).toEqual([
			"#1: sports outside the coach portal",
		]);
	});
});
