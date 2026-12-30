import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CreateFeriasEnrollmentForm } from "./CreateFeriasEnrollmentForm";

const mockCreate = vi.fn();

// A day-priced edition: Mon 6 – Fri 10 July 2026.
vi.mock("@/api/adminFeriasDesportivas", () => ({
	fetchAdminFeriasEdition: () =>
		Promise.resolve({
			id: "ed1",
			name: "Verão 2026",
			startDate: "2026-07-06",
			endDate: "2026-07-10",
			dailyPrograms: [],
			pricePerDayAthlete: 10,
			pricePerDayNonAthlete: 15,
			pricePerWeekAthlete: 40,
			pricePerWeekNonAthlete: 60,
		}),
	createAdminFeriasEnrollment: (...a: unknown[]) => mockCreate(...a),
}));

const rita = { id: "ath-1", name: "Rita Silva", birthDate: "2018-03-01", gender: "F" };
vi.mock("@/api/athletes", () => ({ searchAthletesAdmin: () => Promise.resolve([rita]) }));

describe("CreateFeriasEnrollmentForm", () => {
	afterEach(() => {
		cleanup();
		mockCreate.mockReset();
	});

	it("enrolls a child for the days picked, priced like the parents' form", async () => {
		mockCreate.mockResolvedValue({});
		const user = userEvent.setup();
		render(
			<MemoryRouter initialEntries={["/admin/ferias-desportivas/new?edition=ed1"]}>
				<CreateFeriasEnrollmentForm />
			</MemoryRouter>,
		);

		await user.type(await screen.findByLabelText(/Nome da criança/), "Rita");
		fireEvent.change(screen.getByLabelText(/Data de nascimento/), {
			target: { value: "2018-03-01" },
		});
		await user.type(screen.getByLabelText(/Nome do EE/), "Joana");
		await user.type(screen.getByLabelText(/Email do EE/), "joana@example.pt");
		// Tick the whole week: the week price applies.
		const [weekCheckbox] = screen.getAllByRole("checkbox", { name: /^Escolher a Semana/ });
		await user.click(weekCheckbox as HTMLElement);
		expect(screen.getAllByText("60,00 €").length).toBeGreaterThan(0);

		await user.click(screen.getByRole("button", { name: "Criar inscrição" }));

		await waitFor(() =>
			expect(mockCreate).toHaveBeenCalledWith(
				expect.objectContaining({
					editionId: "ed1",
					selectedDays: ["2026-07-06", "2026-07-07", "2026-07-08", "2026-07-09", "2026-07-10"],
				}),
			),
		);
	});

	it("books an athlete with nothing that was typed for another child", async () => {
		mockCreate.mockResolvedValue({});
		const user = userEvent.setup();
		render(
			<MemoryRouter initialEntries={["/admin/ferias-desportivas/new?edition=ed1"]}>
				<CreateFeriasEnrollmentForm />
			</MemoryRouter>,
		);
		await user.type(await screen.findByLabelText(/NIF da criança/), "501442600");

		await user.click(screen.getByLabelText("Atleta ADCCA"));
		await user.type(screen.getByRole("combobox"), "rita");
		await user.click(await screen.findByText("Rita Silva"));
		await user.click(
			screen.getAllByRole("checkbox", { name: /^Escolher a Semana/ })[0] as HTMLElement,
		);
		await user.click(screen.getByRole("button", { name: "Criar inscrição" }));

		await waitFor(() => expect(mockCreate).toHaveBeenCalled());
		expect(mockCreate.mock.calls[0]?.[0]).toMatchObject({
			athleteId: "ath-1",
			childName: "Rita Silva",
			childBirthDate: "2018-03-01",
			isAdccaAthlete: true,
		});
		expect(mockCreate.mock.calls[0]?.[0].childNif).toBeUndefined();
	});

	it("goes back to the list when opened without an edition, rather than loading forever", async () => {
		render(
			<MemoryRouter initialEntries={["/admin/ferias-desportivas/new"]}>
				<Routes>
					<Route path="/admin/ferias-desportivas/new" element={<CreateFeriasEnrollmentForm />} />
					<Route path="/admin/ferias-desportivas" element={<p>Lista</p>} />
				</Routes>
			</MemoryRouter>,
		);
		expect(await screen.findByText("Lista")).toBeInTheDocument();
	});

	it("refuses a child outside the camps' ages, and an athlete not picked, before sending", async () => {
		const user = userEvent.setup();
		render(
			<MemoryRouter initialEntries={["/admin/ferias-desportivas/new?edition=ed1"]}>
				<CreateFeriasEnrollmentForm />
			</MemoryRouter>,
		);

		await user.type(await screen.findByLabelText(/Nome da criança/), "Rita");
		fireEvent.change(screen.getByLabelText(/Data de nascimento/), {
			target: { value: "2010-03-01" },
		});
		await user.type(screen.getByLabelText(/Nome do EE/), "Joana");
		await user.type(screen.getByLabelText(/Email do EE/), "joana@example.pt");
		const [weekCheckbox] = screen.getAllByRole("checkbox", { name: /^Escolher a Semana/ });
		await user.click(weekCheckbox as HTMLElement);
		await user.click(screen.getByRole("button", { name: "Criar inscrição" }));

		expect(await screen.findByText(/destinam-se a crianças/)).toBeInTheDocument();

		await user.click(screen.getByLabelText("Atleta ADCCA"));
		await user.click(screen.getByRole("button", { name: "Criar inscrição" }));

		expect(await screen.findByText(/Escolha o atleta/)).toBeInTheDocument();
		expect(mockCreate).not.toHaveBeenCalled();
	});
});
