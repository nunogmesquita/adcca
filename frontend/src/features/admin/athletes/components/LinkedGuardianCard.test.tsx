import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { ParentSearchResult } from "@/api/parents";
import { LinkedGuardianCard } from "./LinkedGuardianCard";

afterEach(cleanup);

const guardian: ParentSearchResult = {
	id: "p1",
	name: "Rui Silva",
	email: "rui@test.com",
	phone: null,
	relation: "TUTOR",
	athleteNames: ["Ana Silva", "Tomás Silva"],
	athletes: [],
};

describe("LinkedGuardianCard", () => {
	it("says who the guardian is and links to their record", () => {
		render(<LinkedGuardianCard guardian={guardian} />);

		expect(screen.getByText("Tutor/a legal")).toBeInTheDocument();
		expect(screen.getByText("Ana Silva, Tomás Silva")).toBeInTheDocument();
		expect(screen.getByRole("link")).toHaveAttribute("href", "/admin/encarregados-educacao/p1");
	});

	it("leaves out what the record doesn't have", () => {
		render(<LinkedGuardianCard guardian={{ ...guardian, athleteNames: [] }} />);

		expect(screen.queryByText("Telemóvel:")).toBeNull();
		expect(screen.queryByText("Atletas:")).toBeNull();
	});
});
