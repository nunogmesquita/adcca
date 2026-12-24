import { describe, expect, it } from "vitest";
import type { Metric } from "@/api/coachPhysical";
import {
	changeText,
	cleanProtocol,
	clockOnly,
	decimalsIn,
	offeredMetrics,
	resultText,
	splitBattery,
	verdictLabel,
	windowLabel,
} from "./fitness";

const metric = (code: string): Metric => ({
	id: code,
	code,
	name: code,
	unit: null,
	higherIsBetter: true,
	builtin: true,
});

describe("results as text", () => {
	it("gives every result of a test the decimals of the longest", () => {
		const decimals = decimalsIn([2, 1.98, 1.9]);
		expect(decimals).toBe(2);
		expect(resultText(2, decimals)).toBe("2,00");
		expect(resultText(null, decimals)).toBe("—");
		expect(decimalsIn([])).toBe(0);
	});

	it("signs a change, and says nothing without one", () => {
		expect(changeText(2)).toBe("+2");
		expect(changeText(-0.07)).toBe("-0,07");
		expect(changeText(null)).toBe("");
	});
});

describe("splitBattery", () => {
	it("puts the escalão's tests first, in its order, and folds the rest", () => {
		const { battery, others } = splitBattery([metric("A"), metric("B"), metric("C")], ["C", "A"]);
		expect(battery.map((m) => m.code)).toEqual(["C", "A"]);
		expect(others.map((m) => m.code)).toEqual(["B"]);
	});

	it("shows everything with no battery, as for other sports", () => {
		const { battery, others } = splitBattery([metric("A")], undefined);
		expect(battery).toHaveLength(1);
		expect(others).toHaveLength(0);
	});
});

describe("clockOnly", () => {
	it("reads an hour, and leaves words out", () => {
		expect(clockOnly("18:30")).toBe("18:30");
		expect(clockOnly("fim da tarde")).toBe("");
		expect(clockOnly(null)).toBe("");
	});
});

describe("cleanProtocol", () => {
	it("is null when nothing was filled in", () => {
		expect(cleanProtocol({ device: "", frameRate: null })).toBeNull();
	});

	it("keeps only what was filled in", () => {
		expect(cleanProtocol({ device: "My Jump", surface: "" })).toEqual({ device: "My Jump" });
	});
});

describe("labels", () => {
	it("names each verdict and each window", () => {
		expect(verdictLabel("NOISE")).toBe("Igual");
		expect(verdictLabel(null)).toBe("Poucos dados");
		expect(windowLabel("PRE_SEASON")).toBe("Pré-época");
	});
});

describe("offeredMetrics", () => {
	const metric = (id: string, code: string) => ({
		id,
		code,
		name: code,
		unit: null,
		higherIsBetter: true,
		builtin: true,
	});
	const all = [metric("1", "CMJ"), metric("2", "GR_ABERTURA"), metric("3", "SALTO_BLOCO")];

	it("leaves out the goalkeeper tests for a team without goalkeepers, unless already chosen", () => {
		expect(offeredMetrics(all, { goalkeeper: true })).toHaveLength(3);
		expect(offeredMetrics(all, { goalkeeper: false }).map((m) => m.code)).toEqual([
			"CMJ",
			"SALTO_BLOCO",
		]);
		expect(offeredMetrics(all, { goalkeeper: false }, ["2"])).toHaveLength(3);
	});

	it("leaves out what the sport retired, unless the evaluation already has it", () => {
		const futsal = { goalkeeper: true, retiredTests: ["CMJ"] };
		expect(offeredMetrics(all, futsal).map((m) => m.id)).toEqual(["2", "3"]);
		expect(offeredMetrics(all, futsal, ["1"])).toHaveLength(3);
	});
});
