import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CreateEnrollmentForm } from "./CreateEnrollmentForm";

vi.mock("@/api/admin.ts", () => ({
	createAdminEnrollment: vi.fn(),
	fetchLevelsBySport: vi.fn(),
	fetchSports: () => Promise.resolve([]),
}));
vi.mock("@/hooks/useActivityGroups", () => ({ useActivityGroups: () => ({ activities: [] }) }));

describe("CreateEnrollmentForm: the guardian", () => {
	afterEach(cleanup);

	// What is sent replaces the record of a guardian already on file, so nothing may be assumed.
	it("asks how the guardian is related instead of assuming the father", () => {
		render(
			<MemoryRouter>
				<CreateEnrollmentForm season="2026/2027" onSave={vi.fn()} onCancel={vi.fn()} />
			</MemoryRouter>,
		);

		const relation = screen.getByRole("combobox", { name: /^Parentesco/ });
		expect(relation).toHaveValue("");
		expect(relation).toBeRequired();
	});
});
