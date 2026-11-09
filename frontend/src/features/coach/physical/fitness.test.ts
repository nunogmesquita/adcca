import { describe, expect, it } from "vitest";
import type { AssessmentSummary, Metric } from "@/api/coachPhysical";
import {
	cleanProtocol,
	comparableSessions,
	maturityLabel,
	offeredMetrics,
	splitBattery,
	verdictLabel,
	windowLabel,
} from "./fitness";

const session = (id: string, assessedOn: string, retestOf: string | null = null) =>
	({
		id,
		assessedOn,
		retestOf,
		title: null,
		window: null,
		athletes: 1,
		values: 1,
	}) as AssessmentSummary;

const metric = (code: string): Metric => ({
	id: code,
	code,
	name: code,
	unit: null,
	higherIsBetter: true,
	builtin: true,
});

describe("comparableSessions", () => {
	it("leaves retests out and puts the oldest first", () => {
		const list = [
			session("c", "2026-12-01"),
			session("r", "2026-09-04", "a"),
			session("a", "2026-09-01"),
		];
		expect(comparableSessions(list).map((s) => s.id)).toEqual(["a", "c"]);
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

describe("cleanProtocol", () => {
	it("is null when nothing was filled in", () => {
		expect(cleanProtocol({ device: "", frameRate: null })).toBeNull();
	});

	it("keeps only what was filled in", () => {
		expect(cleanProtocol({ device: "My Jump", surface: "" })).toEqual({ device: "My Jump" });
	});
});

describe("labels", () => {
	it("reads the maturation, or why it is missing", () => {
		const base = { percentOfAdultHeight: null, predictedAdultHeight: null, growthPhase: false };
		expect(maturityLabel({ ...base, status: "ESTIMATED", percentOfAdultHeight: 91.4 })).toBe(
			"91% da altura final",
		);
		expect(maturityLabel({ ...base, status: "NO_PARENT_HEIGHTS" })).toBe("Sem alturas dos pais");
		expect(maturityLabel({ ...base, status: "NO_MEASUREMENTS" })).toBe("Sem altura e peso");
		expect(maturityLabel({ ...base, status: "OUT_OF_AGE" })).toBe("Fora da idade do cálculo");
	});

	it("names each verdict and each window", () => {
		expect(verdictLabel("NOISE")).toBe("Dentro do ruído");
		expect(verdictLabel(null)).toBe("Sem base");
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
		expect(offeredMetrics(all, true)).toHaveLength(3);
		expect(offeredMetrics(all, false).map((m) => m.code)).toEqual(["CMJ", "SALTO_BLOCO"]);
		expect(offeredMetrics(all, false, ["2"])).toHaveLength(3);
	});
});
