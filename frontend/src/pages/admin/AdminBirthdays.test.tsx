import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminBirthdays } from "./AdminBirthdays";

// Helper to build a date string relative to today
function birthdayInDays(daysFromNow: number): string {
	const date = new Date();
	date.setDate(date.getDate() + daysFromNow);
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `2014-${month}-${day}`;
}

function makeEnrollment(overrides: {
	id: string;
	athleteId: string;
	name: string;
	birthDate: string;
	sport: string;
	sportKey: string;
}) {
	return {
		id: overrides.id,
		athlete: {
			id: overrides.athleteId,
			name: overrides.name,
			birthDate: overrides.birthDate,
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
		parentName: "Pai Teste",
		parentEmail: "pai@test.com",
		season: "2026/2027",
		selections: [
			{
				enrollmentId: `enr-${overrides.id}`,
				sport: overrides.sport,
				sportKey: overrides.sportKey,
				levelGroup: "PETIZES",
				assignedActivityCode: null,
			},
		],
		hasSibling: false,
		isCoachChild: false,
		createdAt: "2026-07-01T10:00:00",
	};
}

const defaultEnrollments = [
	makeEnrollment({
		id: "sub-1",
		athleteId: "ath-1",
		name: "João Hoje",
		birthDate: birthdayInDays(0),
		sport: "Futsal",
		sportKey: "FUTSAL",
	}),
	makeEnrollment({
		id: "sub-2",
		athleteId: "ath-2",
		name: "Maria Amanhã",
		birthDate: birthdayInDays(1),
		sport: "Voleibol",
		sportKey: "VOLEIBOL",
	}),
	makeEnrollment({
		id: "sub-3",
		athleteId: "ath-3",
		name: "Pedro Semana",
		birthDate: birthdayInDays(5),
		sport: "Xadrez",
		sportKey: "XADREZ",
	}),
	makeEnrollment({
		id: "sub-4",
		athleteId: "ath-4",
		name: "Ana Longe",
		birthDate: birthdayInDays(60),
		sport: "Dança",
		sportKey: "DANCA",
	}),
];

const { mockFetchEnrollments } = vi.hoisted(() => {
	const mockFetchEnrollments = vi.fn();
	return { mockFetchEnrollments };
});

vi.mock("../../api/admin", () => ({
	fetchSeasons: vi.fn().mockResolvedValue([{ id: "s1", name: "2026/2027", active: true }]),
	fetchAdminEnrollments: mockFetchEnrollments,
}));

describe("AdminBirthdays", () => {
	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
	});

	it("should render page title and subtitle", async () => {
		mockFetchEnrollments.mockResolvedValue(defaultEnrollments);
		render(<AdminBirthdays />);

		await waitFor(() => {
			expect(screen.getByRole("heading", { name: "Aniversários" })).toBeInTheDocument();
			expect(
				screen.getByText("Aniversários dos atletas inscritos na época selecionada"),
			).toBeInTheDocument();
		});
	});

	it("should show season selector", async () => {
		mockFetchEnrollments.mockResolvedValue(defaultEnrollments);
		render(<AdminBirthdays />);

		await waitFor(() => {
			expect(screen.getByText("Época:")).toBeInTheDocument();
			expect(screen.getByRole("combobox")).toBeInTheDocument();
		});
	});

	it("should display today's birthday banner", async () => {
		mockFetchEnrollments.mockResolvedValue(defaultEnrollments);
		render(<AdminBirthdays />);

		await waitFor(() => {
			expect(screen.getAllByText(/Hoje fazem anos/).length).toBeGreaterThan(0);
			expect(screen.getAllByText(/João Hoje/).length).toBeGreaterThan(0);
		});
	});

	it("should show upcoming birthdays in the sidebar", async () => {
		mockFetchEnrollments.mockResolvedValue(defaultEnrollments);
		render(<AdminBirthdays />);

		await waitFor(() => {
			expect(screen.getAllByText("João Hoje").length).toBeGreaterThan(0);
			expect(screen.getAllByText("Maria Amanhã").length).toBeGreaterThan(0);
			expect(screen.getAllByText("Pedro Semana").length).toBeGreaterThan(0);
		});
	});

	it("should not show athletes with birthdays beyond 30 days in upcoming sidebar", async () => {
		mockFetchEnrollments.mockResolvedValue(defaultEnrollments);
		render(<AdminBirthdays />);

		await waitFor(() => {
			expect(screen.getAllByText("João Hoje").length).toBeGreaterThan(0);
		});

		// "Ana Longe" should NOT appear in the upcoming section (60 days away)
		// but might appear in the year breakdown. Check that "Hoje!" and "Amanhã" exist
		// as countdown labels, confirming the upcoming section renders.
		const todayBadges = screen.getAllByText("Hoje!");
		expect(todayBadges.length).toBeGreaterThan(0);

		// "Ana Longe" should not have a countdown badge (only in year breakdown)
		const allText = document.body.textContent ?? "";
		expect(allText).toContain("Ana Longe"); // present in year breakdown
		expect(allText).not.toContain("60 dias"); // but not in upcoming (max 30)
	});

	it("should show correct countdown labels", async () => {
		mockFetchEnrollments.mockResolvedValue(defaultEnrollments);
		render(<AdminBirthdays />);

		await waitFor(() => {
			expect(screen.getAllByText("Hoje!").length).toBeGreaterThan(0);
			expect(screen.getAllByText("Amanhã").length).toBeGreaterThan(0);
			expect(screen.getAllByText("5 dias").length).toBeGreaterThan(0);
		});
	});

	it("should display stats summary with correct total athletes", async () => {
		mockFetchEnrollments.mockResolvedValue(defaultEnrollments);
		render(<AdminBirthdays />);

		await waitFor(() => {
			expect(screen.getAllByText("Resumo").length).toBeGreaterThan(0);
			expect(screen.getAllByText("Total atletas").length).toBeGreaterThan(0);
			// 4 unique athletes
			expect(screen.getAllByText("4").length).toBeGreaterThan(0);
		});
	});

	it("should render the calendar with weekday headers", async () => {
		mockFetchEnrollments.mockResolvedValue(defaultEnrollments);
		render(<AdminBirthdays />);

		await waitFor(() => {
			expect(screen.getAllByText("Seg").length).toBeGreaterThan(0);
			expect(screen.getAllByText("Ter").length).toBeGreaterThan(0);
			expect(screen.getAllByText("Qua").length).toBeGreaterThan(0);
			expect(screen.getAllByText("Qui").length).toBeGreaterThan(0);
			expect(screen.getAllByText("Sex").length).toBeGreaterThan(0);
			expect(screen.getAllByText("Sáb").length).toBeGreaterThan(0);
			expect(screen.getAllByText("Dom").length).toBeGreaterThan(0);
		});
	});

	it("should render the full year breakdown with all 12 months", async () => {
		mockFetchEnrollments.mockResolvedValue(defaultEnrollments);
		render(<AdminBirthdays />);

		await waitFor(() => {
			expect(screen.getAllByText("Todos os aniversários por mês").length).toBeGreaterThan(0);
			expect(screen.getAllByText("Janeiro").length).toBeGreaterThan(0);
			expect(screen.getAllByText("Fevereiro").length).toBeGreaterThan(0);
			expect(screen.getAllByText("Dezembro").length).toBeGreaterThan(0);
		});
	});

	it("should navigate to previous and next months", async () => {
		mockFetchEnrollments.mockResolvedValue(defaultEnrollments);
		const user = userEvent.setup();
		render(<AdminBirthdays />);

		const monthNames = [
			"Janeiro",
			"Fevereiro",
			"Março",
			"Abril",
			"Maio",
			"Junho",
			"Julho",
			"Agosto",
			"Setembro",
			"Outubro",
			"Novembro",
			"Dezembro",
		];

		const today = new Date();

		await waitFor(() => {
			expect(screen.getByLabelText("Mês seguinte")).toBeInTheDocument();
		});

		// Navigate to next month
		await user.click(screen.getByLabelText("Mês seguinte"));

		const nextMonthIdx = (today.getMonth() + 1) % 12;
		const nextYear = today.getMonth() === 11 ? today.getFullYear() + 1 : today.getFullYear();

		await waitFor(() => {
			expect(screen.getByText(`${monthNames[nextMonthIdx]} ${nextYear}`)).toBeInTheDocument();
		});

		// Navigate back
		await user.click(screen.getByLabelText("Mês anterior"));

		await waitFor(() => {
			expect(
				screen.getByText(`${monthNames[today.getMonth()]} ${today.getFullYear()}`),
			).toBeInTheDocument();
		});
	});

	it("should show sport information for each athlete", async () => {
		mockFetchEnrollments.mockResolvedValue(defaultEnrollments);
		render(<AdminBirthdays />);

		await waitFor(() => {
			expect(screen.getAllByText("Futsal").length).toBeGreaterThan(0);
			expect(screen.getAllByText("Voleibol").length).toBeGreaterThan(0);
			expect(screen.getAllByText("Xadrez").length).toBeGreaterThan(0);
		});
	});

	it("should deduplicate athletes enrolled in multiple activities", async () => {
		mockFetchEnrollments.mockResolvedValue([
			makeEnrollment({
				id: "sub-a",
				athleteId: "ath-dup",
				name: "Duplicado",
				birthDate: birthdayInDays(3),
				sport: "Futsal",
				sportKey: "FUTSAL",
			}),
			makeEnrollment({
				id: "sub-b",
				athleteId: "ath-dup",
				name: "Duplicado",
				birthDate: birthdayInDays(3),
				sport: "Voleibol",
				sportKey: "VOLEIBOL",
			}),
		]);

		render(<AdminBirthdays />);

		await waitFor(() => {
			expect(screen.getAllByText("Duplicado").length).toBeGreaterThan(0);
		});

		// Total athletes stat should show 1, not 2
		expect(screen.getAllByText("1").length).toBeGreaterThan(0);
	});
});
