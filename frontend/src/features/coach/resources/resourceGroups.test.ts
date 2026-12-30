import { describe, expect, it } from "vitest";
import type { CoachResource } from "@/api/coachResources";
import { groupResources } from "./resourceGroups";

const resource = (over: Partial<CoachResource>): CoachResource => ({
	id: "r1",
	title: "Manual",
	category: "TRAINING",
	kind: "LINK",
	source: null,
	url: "https://a.pt",
	authorName: null,
	canManage: false,
	createdAt: "2026-10-31T10:00:00Z",
	...over,
});

const items = [
	resource({ id: "a", title: "Saúde do atleta", category: "HEALTH" }),
	resource({ id: "b", title: "Jogos reduzidos", source: "Gomes et al. 2024" }),
	resource({ id: "c", title: "Saídas do guarda-redes", category: "GOALKEEPER" }),
];

describe("groupResources", () => {
	it("keeps the categories in the club's order and drops the empty ones", () => {
		expect(groupResources(items, "", "ALL").map((g) => g.category)).toEqual([
			"TRAINING",
			"GOALKEEPER",
			"HEALTH",
		]);
	});

	it("narrows to one category", () => {
		const groups = groupResources(items, "", "HEALTH");
		expect(groups).toHaveLength(1);
		expect(groups[0]!.items.map((r) => r.id)).toEqual(["a"]);
	});

	it("searches title and source, ignoring accents and case", () => {
		expect(groupResources(items, "saude", "ALL")[0]!.items[0]!.id).toBe("a");
		expect(groupResources(items, " GOMES ", "ALL")[0]!.items[0]!.id).toBe("b");
		expect(groupResources(items, "nada", "ALL")).toEqual([]);
	});
});
