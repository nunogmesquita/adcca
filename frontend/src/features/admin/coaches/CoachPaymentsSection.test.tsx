import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CoachPaymentsSection } from "./CoachPaymentsSection";

const mockFetch = vi.fn();
const mockCreate = vi.fn();
const mockUpdate = vi.fn();
const mockDelete = vi.fn();

vi.mock("@/api/coachPayments", () => ({
	fetchCoachPayments: (...a: unknown[]) => mockFetch(...a),
	createCoachPayment: (...a: unknown[]) => mockCreate(...a),
	updateCoachPayment: (...a: unknown[]) => mockUpdate(...a),
	deleteCoachPayment: (...a: unknown[]) => mockDelete(...a),
}));

const COACH_ID = "coach-1";

const regular = {
	id: "p1",
	coachId: COACH_ID,
	description: "Honorários mensais",
	amount: 300,
	date: "2026-02-01",
	isRecurring: true,
	recurrenceEnd: null,
	parentEntryId: null,
	kind: "REGULAR" as const,
	createdAt: null,
};

const extra = {
	id: "p2",
	coachId: COACH_ID,
	description: "Horas extra",
	amount: 50,
	date: "2026-02-10",
	isRecurring: false,
	recurrenceEnd: null,
	parentEntryId: null,
	kind: "EXTRA" as const,
	createdAt: null,
};

describe("CoachPaymentsSection", () => {
	beforeEach(() => {
		mockFetch.mockResolvedValue([regular, extra]);
		mockCreate.mockResolvedValue(extra);
		mockUpdate.mockResolvedValue(extra);
		mockDelete.mockResolvedValue(undefined);
	});

	afterEach(() => {
		cleanup();
		vi.clearAllMocks();
	});

	it("renders the payment list", async () => {
		render(<CoachPaymentsSection coachId={COACH_ID} />);
		await waitFor(() => {
			expect(screen.getByText("Honorários mensais")).toBeInTheDocument();
			expect(screen.getByText("Horas extra")).toBeInTheDocument();
		});
	});

	it("shows empty state when no payments", async () => {
		mockFetch.mockResolvedValue([]);
		render(<CoachPaymentsSection coachId={COACH_ID} />);
		await waitFor(() => {
			expect(screen.getByText("Sem pagamentos registados.")).toBeInTheDocument();
		});
	});

	it("adds an extra payment", async () => {
		const user = userEvent.setup();
		render(<CoachPaymentsSection coachId={COACH_ID} />);
		await waitFor(() => screen.getByText("Horas extra"));

		await user.click(screen.getByText("Adicionar pagamento"));
		await user.type(screen.getByPlaceholderText("Ex: Horas extra"), "Torneio");
		await user.type(screen.getByPlaceholderText("Ex: 50.00"), "75");
		await user.click(screen.getByText("Guardar"));

		await waitFor(() => {
			expect(mockCreate).toHaveBeenCalledWith(
				COACH_ID,
				expect.objectContaining({ description: "Torneio", amount: 75 }),
			);
		});
	});

	it("deletes a payment", async () => {
		const user = userEvent.setup();
		render(<CoachPaymentsSection coachId={COACH_ID} />);
		await waitFor(() => screen.getByText("Horas extra"));

		// row action: second row is the one-off extra (p2), non-recurring
		await user.click(screen.getAllByText("Eliminar")[1] as HTMLElement);
		await waitFor(() => screen.getByText("Tem a certeza que pretende eliminar este pagamento?"));
		const eliminarEls = screen.getAllByText("Eliminar");
		await user.click(eliminarEls[eliminarEls.length - 1] as HTMLElement);

		await waitFor(() => {
			expect(mockDelete).toHaveBeenCalledWith(COACH_ID, "p2");
		});
	});
});
