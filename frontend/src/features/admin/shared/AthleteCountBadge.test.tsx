import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AthleteCountBadge } from "./AthleteCountBadge";

afterEach(() => {
	cleanup();
});

describe("AthleteCountBadge", () => {
	it("renders '0' when both counts are zero", () => {
		render(<AthleteCountBadge activeCount={0} suspendedCount={0} />);
		expect(screen.getByText("0")).toBeInTheDocument();
	});

	it("renders only active badge when no suspended athletes", () => {
		render(<AthleteCountBadge activeCount={12} suspendedCount={0} />);
		expect(screen.getByText("12")).toBeInTheDocument();
		expect(screen.getByTitle("Ativo")).toBeInTheDocument();
		expect(screen.queryByTitle("Suspenso")).not.toBeInTheDocument();
	});

	it("renders both badges when there are suspended athletes", () => {
		render(<AthleteCountBadge activeCount={10} suspendedCount={2} />);
		expect(screen.getByText("10")).toBeInTheDocument();
		expect(screen.getByText("(2)")).toBeInTheDocument();
		expect(screen.getByTitle("Ativo")).toBeInTheDocument();
		expect(screen.getByTitle("Suspenso")).toBeInTheDocument();
	});

	it("active badge has green styling", () => {
		render(<AthleteCountBadge activeCount={5} suspendedCount={0} />);
		const badge = screen.getByTitle("Ativo");
		expect(badge.className).toContain("bg-green-100");
		expect(badge.className).toContain("text-green-700");
	});

	it("suspended badge has red styling", () => {
		render(<AthleteCountBadge activeCount={5} suspendedCount={3} />);
		const badge = screen.getByTitle("Suspenso");
		expect(badge.className).toContain("bg-red-100");
		expect(badge.className).toContain("text-red-700");
	});

	it("renders correctly when all athletes are suspended", () => {
		render(<AthleteCountBadge activeCount={0} suspendedCount={4} />);
		expect(screen.getByText("0")).toBeInTheDocument();
		expect(screen.getByText("(4)")).toBeInTheDocument();
		expect(screen.getByTitle("Ativo")).toBeInTheDocument();
		expect(screen.getByTitle("Suspenso")).toBeInTheDocument();
	});
});
