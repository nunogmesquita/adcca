import { describe, expect, it } from "vitest";
import { kitLabel } from "./kitLabel";

describe("kitLabel", () => {
	it("prefixes Kit once", () => {
		expect(kitLabel("Futsal - Petizes")).toBe("Kit Futsal - Petizes");
		expect(kitLabel("Kit Voleibol - Infantis a Juvenis")).toBe("Kit Voleibol - Infantis a Juvenis");
		expect(kitLabel("Kitesurf")).toBe("Kit Kitesurf");
	});
});
