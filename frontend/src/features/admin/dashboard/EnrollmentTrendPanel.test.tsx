import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { giveSize } from "@/test/layout";
import { formatDayMonth } from "@/utils/dateUtils";
import type { TrendPoint } from "./dashboardData";
import { EnrollmentTrendPanel } from "./EnrollmentTrendPanel";

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

const renderPanel = (trend: TrendPoint[]) =>
	render(<EnrollmentTrendPanel status="ready" trend={trend} onRetry={vi.fn()} />);

describe("EnrollmentTrendPanel", () => {
	it("gives the total so far, and the total of the week under the pointer", () => {
		giveSize(400, 200);
		renderPanel([
			{ week: "2026-08-31", total: 12 },
			{ week: "2026-09-07", total: 48 },
			{ week: "2026-09-14", total: 97 },
		]);
		expect(screen.getByText("97 inscrições")).toBeInTheDocument();
		fireEvent.pointerMove(screen.getByRole("application"), { clientX: 210, clientY: 50 });
		const lines = screen.getByRole("status").querySelectorAll("p");
		expect([...lines].map((line) => line.textContent)).toEqual([
			`Semana de ${formatDayMonth("2026-09-07", "short")}`,
			"48",
		]);
	});

	it("draws no chart before the first enrolment", () => {
		giveSize(400, 200);
		renderPanel([]);
		expect(screen.queryByRole("application")).not.toBeInTheDocument();
	});
});
