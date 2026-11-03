import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { DiagramFrame } from "@/api/coachMoves";
import { CourtDiagram } from "./CourtDiagram";

afterEach(cleanup);

const frame: DiagramFrame = {
	view: "HALF_ATTACK",
	note: null,
	items: [
		{ kind: "PLAYER", x: 30, y: 10, side: "OURS", label: "PV" },
		{ kind: "ARROW", x: 30, y: 10, toX: 38, toY: 10, style: "RUN" },
	],
};

describe("CourtDiagram", () => {
	it("shows the half asked for and names the picture", () => {
		render(<CourtDiagram frame={frame} label="Canto: bloqueio e remate" />);
		const svg = screen.getByRole("img", { name: "Canto: bloqueio e remate" });
		expect(svg.getAttribute("viewBox")).toBe("20 -1 21 22");
		expect(screen.getByText("PV")).toBeTruthy();
		expect(svg.querySelector("polyline[stroke-dasharray]")).not.toBeNull();
	});

	it("stays out of the reading order without a label", () => {
		const { container } = render(<CourtDiagram frame={frame} theme="print" />);
		expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
		expect(container.querySelector("rect")?.getAttribute("fill")).toBe("#eef1f6");
	});
});
