import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AdminEnrollments } from "./AdminEnrollments";

vi.mock("../../api/admin", () => ({
	fetchAdminEnrollments: vi.fn().mockResolvedValue([
		{
			id: "sub-1",
			athleteName: "João Silva",
			parentName: "Maria Silva",
			parentEmail: "maria@example.com",
			season: "2026/2027",
			activityCodes: ["FUT1", "XAD1"],
			hasSibling: true,
			isCoachChild: false,
			createdAt: "2026-07-01T10:00:00Z",
		},
		{
			id: "sub-2",
			athleteName: "Ana Pereira",
			parentName: "Carlos Pereira",
			parentEmail: "carlos@example.com",
			season: "2026/2027",
			activityCodes: ["VOL2"],
			hasSibling: false,
			isCoachChild: false,
			createdAt: "2026-07-02T14:30:00Z",
		},
	]),
}));

describe("AdminEnrollments", () => {
	it("should render enrollment list", async () => {
		render(<AdminEnrollments />);

		await waitFor(() => {
			expect(screen.getByText("João Silva")).toBeInTheDocument();
			expect(screen.getByText("Ana Pereira")).toBeInTheDocument();
		});
	});

	it("should display activity codes as badges", async () => {
		render(<AdminEnrollments />);

		await waitFor(() => {
			expect(screen.getByText("FUT1")).toBeInTheDocument();
			expect(screen.getByText("XAD1")).toBeInTheDocument();
			expect(screen.getByText("VOL2")).toBeInTheDocument();
		});
	});

	it("should display parent information", async () => {
		render(<AdminEnrollments />);

		await waitFor(() => {
			expect(screen.getAllByText("maria@example.com").length).toBeGreaterThan(0);
			expect(screen.getAllByText("carlos@example.com").length).toBeGreaterThan(0);
		});
	});
});
