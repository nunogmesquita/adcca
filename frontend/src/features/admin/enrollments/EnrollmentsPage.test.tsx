import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { EnrollmentsPage } from "./EnrollmentsPage";

vi.mock("@/api/admin", () => ({
	fetchSeasons: vi.fn().mockResolvedValue([{ id: "s1", name: "2026/2027", active: true }]),
	activateSeason: vi.fn(),
	deleteAdminEnrollment: vi.fn(),
	fetchAdminEnrollments: vi.fn().mockResolvedValue([
		{
			id: "sub-1",
			athlete: {
				id: "ath-1",
				name: "João Silva",
				birthDate: "2015-03-10",
				gender: "M",
				schoolYear: "4ANO",
				phone: null,
				nif: null,
				cc: null,
				niss: null,
				healthNumber: null,
				address: null,
				zipCode: null,
				city: null,
				height: null,
				weight: null,
				isCaldinhasStudent: false,
			},
			parentName: "Maria Silva",
			parentEmail: "maria@example.com",
			season: "2026/2027",
			selections: [
				{
					enrollmentId: "enr-1",
					sport: "Futsal",

					level: "Petizes",
				},
				{
					enrollmentId: "enr-2",
					sport: "Xadrez",

					level: "Iniciados",
				},
			],
			hasSibling: true,
			isCoachChild: false,
			createdAt: "2026-07-01T10:00:00",
		},
		{
			id: "sub-2",
			athlete: {
				id: "ath-2",
				name: "Ana Pereira",
				birthDate: "2016-09-22",
				gender: "F",
				schoolYear: "3ANO",
				phone: null,
				nif: null,
				cc: null,
				niss: null,
				healthNumber: null,
				address: null,
				zipCode: null,
				city: null,
				height: null,
				weight: null,
				isCaldinhasStudent: false,
			},
			parentName: "Carlos Pereira",
			parentEmail: "carlos@example.com",
			season: "2026/2027",
			selections: [
				{
					enrollmentId: "enr-3",
					sport: "Voleibol",

					level: "Minis",
				},
			],
			hasSibling: false,
			isCoachChild: false,
			createdAt: "2026-07-02T14:30:00",
		},
	]),
	fetchSports: vi.fn().mockResolvedValue(["Futsal", "Voleibol", "Xadrez"]),
	fetchLocations: vi.fn().mockResolvedValue(["Pavilhão", "Ginásio Pequeno"]),
	fetchPrograms: vi.fn().mockResolvedValue(["Regular", "Hoopi"]),
}));

vi.mock("@/api/enrollments", async () => {
	const adminMock = await vi.importMock<typeof import("@/api/admin")>("@/api/admin");
	return adminMock;
});

vi.mock("@/api/seasons", async () => {
	const adminMock = await vi.importMock<typeof import("@/api/admin")>("@/api/admin");
	return adminMock;
});

describe("AdminEnrollments", () => {
	it("should render enrollment list", async () => {
		render(
			<MemoryRouter>
				<EnrollmentsPage />
			</MemoryRouter>,
		);

		await waitFor(() => {
			expect(screen.getByText("João Silva")).toBeInTheDocument();
			expect(screen.getByText("Ana Pereira")).toBeInTheDocument();
		});
	});

	it("should display sport names as badges", async () => {
		render(
			<MemoryRouter>
				<EnrollmentsPage />
			</MemoryRouter>,
		);

		await waitFor(() => {
			expect(screen.getAllByText("Futsal").length).toBeGreaterThan(0);
			expect(screen.getAllByText("Xadrez").length).toBeGreaterThan(0);
			expect(screen.getAllByText("Voleibol").length).toBeGreaterThan(0);
		});
	});

	it("should display parent information", async () => {
		render(
			<MemoryRouter>
				<EnrollmentsPage />
			</MemoryRouter>,
		);

		await waitFor(() => {
			expect(screen.getAllByText("maria@example.com").length).toBeGreaterThan(0);
			expect(screen.getAllByText("carlos@example.com").length).toBeGreaterThan(0);
		});
	});
});
