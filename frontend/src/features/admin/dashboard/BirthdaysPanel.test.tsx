import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BirthdaysPanel } from "./BirthdaysPanel";
import type { UpcomingBirthday } from "./dashboardData";

afterEach(cleanup);

const birthday = (over: Partial<UpcomingBirthday>): UpcomingBirthday => ({
	id: "1",
	name: "Maria Mesquita",
	birthDate: "2022-11-19",
	to: "/admin/atletas/1",
	isCoach: false,
	date: new Date(2026, 10, 19),
	inDays: 3,
	turns: 4,
	...over,
});

describe("BirthdaysPanel", () => {
	it("gives athletes their age, and coaches their title and age", () => {
		render(
			<MemoryRouter>
				<BirthdaysPanel
					status="ready"
					onRetry={vi.fn()}
					birthdays={[
						birthday({}),
						birthday({ id: "2", name: "Ana Costa", isCoach: true, gender: "F", turns: 35 }),
						birthday({ id: "3", name: "Rui Lopes", isCoach: true, gender: null, turns: 50 }),
					]}
				/>
			</MemoryRouter>,
		);
		expect(screen.getByText("faz 4 anos")).toBeInTheDocument();
		expect(screen.getByText("Treinadora · faz 35 anos")).toBeInTheDocument();
		expect(screen.getByText("Treinador(a) · faz 50 anos")).toBeInTheDocument();
	});
});
