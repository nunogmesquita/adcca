import { describe, expect, it } from "vitest";
import { grantedEntityIds } from "./documents";

function fakeGrant(payload: unknown): string {
	const encoded = btoa(JSON.stringify(payload))
		.replace(/\+/g, "-")
		.replace(/\//g, "_")
		.replace(/=+$/, "");
	return `header.${encoded}.signature`;
}

describe("grantedEntityIds", () => {
	it("reads the entity ids from the grant payload", () => {
		expect(grantedEntityIds(fakeGrant({ entities: ["a1", "p1"] }))).toEqual(["a1", "p1"]);
	});

	it("returns nothing for a missing or malformed grant", () => {
		expect(grantedEntityIds(null)).toEqual([]);
		expect(grantedEntityIds("not-a-jwt")).toEqual([]);
		expect(grantedEntityIds(fakeGrant({ sub: "x" }))).toEqual([]);
	});
});
