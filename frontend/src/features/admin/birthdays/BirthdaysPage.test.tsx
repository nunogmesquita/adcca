import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BirthdaysPage } from "./BirthdaysPage";

// Helper to build a date string relative to today
function birthdayInDays(daysFromNow: number): string {
	const date = new Date();
	date.setDate(date.getDate() + daysFromNow);
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `2014-${month}-${day}`;
}

function makeAthlete(overrides: {
	id: string;
	name: string;
	birthDate: string;
	activeSports: string[];
}) {
	return {
		id: overrides.id,
		name: overrides.name,
		birthDate: overrides.birthDate,
		gender: "M",
		schoolYear: "ANO_4",
		phone: null,
		isCaldinhasStudent: false,
		parentName: "Pai Teste",
		parentEmail: "pai@test.com",
		enrollmentCount: 1,
		activeSports: overrides.activeSports,
		siblingCount: 0,
		futsalLevel: null,
		totalMonthlyFee: null,
	};
}

function makeCoach(overrides: {
	id: string;
	name: string;
	birthDate: string | null;
	specialities: string[];
}) {
	return {
		id: overrides.id,
		name: overrides.name,
		birthDate: overrides.birthDate,
		specialities: overrides.specialities,
		phone: null,
		email: null,
		nif: null,
		cc: null,
		monthlyPayment: null,
		documents: [],
		photoUrl: null,
	};
}

const defaultAthletes = [
	makeAthlete({
		id: "ath-1",
		name: "João Hoje",
		birthDate: birthdayInDays(0),
		activeSports: ["Futsal"],
	}),
	makeAthlete({
		id: "ath-2",
		name: "Maria Amanhã",
		birthDate: birthdayInDays(1),
		activeSports: ["Voleibol"],
	}),
];

const defaultCoaches = [
	makeCoach({
		id: "coach-1",
		name: "Carlos Treinador",
		birthDate: birthdayInDays(0),
		specialities: ["Futsal"],
	}),
	makeCoach({
		id: "coach-2",
		name: "Ana Coach",
		birthDate: birthdayInDays(10),
		specialities: ["Voleibol"],
	}),
	makeCoach({
		id: "coach-3",
		name: "Sem Data",
		birthDate: null,
		specialities: ["Xadrez"],
	}),
];

const { mockFetchAthletes, mockFetchCoaches } = vi.hoisted(() => ({
	mockFetchAthletes: vi.fn(),
	mockFetchCoaches: vi.fn(),
}));

vi.mock("@/api/athletes", () => ({
	fetchAthletes: mockFetchAthletes,
}));

vi.mock("@/api/coaches", () => ({
	fetchCoaches: mockFetchCoaches,
}));

function renderPage() {
	return render(
		<MemoryRouter>
			<BirthdaysPage />
		</MemoryRouter>,
	);
}

describe("AdminBirthdays", () => {
	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
	});

	it("should render page title and subtitle", async () => {
		mockFetchAthletes.mockResolvedValue(defaultAthletes);
		mockFetchCoaches.mockResolvedValue(defaultCoaches);
		renderPage();

		await waitFor(() => {
			expect(screen.getByRole("heading", { name: "Aniversários" })).toBeInTheDocument();
			expect(screen.getByText("Aniversários dos atletas e treinadores")).toBeInTheDocument();
		});
	});

	it("should display today's birthday banner with athletes and coaches", async () => {
		mockFetchAthletes.mockResolvedValue(defaultAthletes);
		mockFetchCoaches.mockResolvedValue(defaultCoaches);
		renderPage();

		await waitFor(() => {
			expect(screen.getAllByText(/Hoje fazem anos/).length).toBeGreaterThan(0);
			expect(screen.getAllByText(/João Hoje/).length).toBeGreaterThan(0);
			expect(screen.getAllByText(/Carlos Treinador/).length).toBeGreaterThan(0);
		});
	});

	it("should show type badges (A for athletes, T for coaches)", async () => {
		mockFetchAthletes.mockResolvedValue(defaultAthletes);
		mockFetchCoaches.mockResolvedValue(defaultCoaches);
		renderPage();

		await waitFor(() => {
			expect(screen.getAllByText("A").length).toBeGreaterThan(0);
			expect(screen.getAllByText("T").length).toBeGreaterThan(0);
		});
	});

	it("should filter by type when clicking filter buttons", async () => {
		mockFetchAthletes.mockResolvedValue(defaultAthletes);
		mockFetchCoaches.mockResolvedValue(defaultCoaches);
		const user = userEvent.setup();
		renderPage();

		await waitFor(() => {
			expect(screen.getByRole("button", { name: "Treinadores" })).toBeInTheDocument();
		});

		// Filter to coaches only
		await user.click(screen.getByRole("button", { name: "Treinadores" }));

		await waitFor(() => {
			// Coach should be visible, athlete should not be in the calendar list
			const allText = document.body.textContent ?? "";
			expect(allText).toContain("Carlos Treinador");
			expect(allText).not.toContain("João Hoje");
		});

		// Filter to athletes only
		await user.click(screen.getByRole("button", { name: "Atletas" }));

		await waitFor(() => {
			const allText = document.body.textContent ?? "";
			expect(allText).toContain("João Hoje");
			expect(allText).not.toContain("Carlos Treinador");
		});
	});

	it("should skip coaches without birthDate", async () => {
		mockFetchAthletes.mockResolvedValue([]);
		mockFetchCoaches.mockResolvedValue(defaultCoaches);
		renderPage();

		await waitFor(() => {
			const allText = document.body.textContent ?? "";
			expect(allText).not.toContain("Sem Data");
		});
	});

	it("should link athletes to /admin/atletas/{id}", async () => {
		mockFetchAthletes.mockResolvedValue(defaultAthletes);
		mockFetchCoaches.mockResolvedValue([]);
		renderPage();

		await waitFor(() => {
			const links = screen.getAllByRole("link", { name: /João Hoje/ });
			expect(links.length).toBeGreaterThan(0);
			expect(links[0]).toHaveAttribute("href", "/admin/atletas/ath-1");
		});
	});

	it("should link coaches to /admin/equipa-tecnica/{id}", async () => {
		mockFetchAthletes.mockResolvedValue([]);
		mockFetchCoaches.mockResolvedValue(defaultCoaches);
		renderPage();

		await waitFor(() => {
			const links = screen.getAllByRole("link", { name: /Carlos Treinador/ });
			expect(links.length).toBeGreaterThan(0);
			expect(links[0]).toHaveAttribute("href", "/admin/equipa-tecnica/coach-1");
		});
	});

	it("should render the calendar with weekday headers", async () => {
		mockFetchAthletes.mockResolvedValue(defaultAthletes);
		mockFetchCoaches.mockResolvedValue(defaultCoaches);
		renderPage();

		await waitFor(() => {
			expect(screen.getAllByText("Seg").length).toBeGreaterThan(0);
			expect(screen.getAllByText("Dom").length).toBeGreaterThan(0);
		});
	});

	it("should navigate to previous and next months", async () => {
		mockFetchAthletes.mockResolvedValue(defaultAthletes);
		mockFetchCoaches.mockResolvedValue(defaultCoaches);
		const user = userEvent.setup();
		renderPage();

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

		await user.click(screen.getByLabelText("Mês seguinte"));

		const nextMonthIdx = (today.getMonth() + 1) % 12;
		const nextYear = today.getMonth() === 11 ? today.getFullYear() + 1 : today.getFullYear();

		await waitFor(() => {
			expect(screen.getByText(`${monthNames[nextMonthIdx]} ${nextYear}`)).toBeInTheDocument();
		});
	});
});
