import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	type ActivityRemovalPreview,
	type AthleteActivity,
	fetchActivityRemoval,
	removeAthleteActivity,
} from "@/api/athleteActivities";
import { activity, MARTIM, removalPreview } from "./activityFixtures";
import { RemoveActivityDialog } from "./RemoveActivityDialog";

vi.mock("@/api/athleteActivities", async (original) => ({
	...(await original<typeof import("@/api/athleteActivities")>()),
	fetchActivityRemoval: vi.fn(),
	removeAthleteActivity: vi.fn(),
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

function show(preview: ActivityRemovalPreview, row: AthleteActivity = activity()) {
	vi.mocked(fetchActivityRemoval).mockResolvedValue(preview);
	vi.mocked(removeAthleteActivity).mockResolvedValue();
	const onRemoved = vi.fn();
	render(
		<RemoveActivityDialog
			athlete={MARTIM}
			activity={row}
			onClose={vi.fn()}
			onRemoved={onRemoved}
		/>,
	);
	return onRemoved;
}

async function changes() {
	const box = await screen.findByRole("region", { name: "O que muda" });
	const terms = within(box).getAllByRole("term");
	const values = within(box).getAllByRole("definition");
	return Object.fromEntries(
		terms.map((term, i) => [term.textContent, values[i]?.textContent?.replace(/\s/g, " ")]),
	);
}

const december = {
	invoiceId: "inv-1",
	referenceMonth: "2026-12",
	status: "SENT",
	enrollmentAmount: 20,
	allowedActions: ["KEEP", "REMOVE_LINE", "CHANGE_VALUE"],
} as ActivityRemovalPreview["invoices"][number];

describe("RemoveActivityDialog", () => {
	it("says what removing does, and removes with the decision on each issued invoice", async () => {
		// Given
		const onRemoved = show(removalPreview({ promotes: true, invoices: [december] }));

		// Then
		expect(await changes()).toEqual({
			Mensalidade: "45,00 € → 25,00 €",
			Equipas: "Sai de Infantis A e perde o nº 7",
			Vaga: "Passa para o primeiro da lista de espera",
			Email: "A encarregada de educação é avisada",
		});
		expect(screen.getByText("Faturas já emitidas com esta atividade:")).toBeInTheDocument();

		// When
		await userEvent.selectOptions(
			screen.getByLabelText("O que fazer com a fatura de dezembro"),
			"REMOVE_LINE",
		);
		await userEvent.click(screen.getByRole("button", { name: "Remover atividade" }));

		// Then
		await waitFor(() => expect(onRemoved).toHaveBeenCalledOnce());
		expect(removeAthleteActivity).toHaveBeenCalledWith("ath-1", "enr-futsal", [
			{ invoiceId: "inv-1", action: "REMOVE_LINE" },
		]);
	});

	it("says first that the last activity archives the athlete, and the guardian with no other", async () => {
		show(
			removalPreview({
				monthlyBefore: 25,
				monthlyAfter: 0,
				athleteArchived: true,
				parentArchived: true,
				pendingPurchases: ["Colónias - Verão (Martim)"],
			}),
		);

		expect(
			await screen.findByText(
				"É a única atividade do Martim, que por isso fica arquivado. A encarregada de educação, Carla Faria, também fica arquivada, porque não tem outros atletas ativos.",
			),
		).toBeInTheDocument();
		expect(screen.getByText("Colónias - Verão (Martim)")).toBeInTheDocument();
		expect(await changes()).toMatchObject({ Mensalidade: "Deixa de ser cobrada" });
		expect(screen.getByRole("button", { name: "Remover e arquivar" })).toBeInTheDocument();
	});

	it("leaves the guardian out when they have another athlete", async () => {
		show(removalPreview({ athleteArchived: true }));

		expect(
			await screen.findByText("É a única atividade do Martim, que por isso fica arquivado."),
		).toBeInTheDocument();
	});

	it("gives up a place on a waiting list, keeping what it was to replace", async () => {
		show(
			removalPreview({ monthlyBefore: 25, monthlyAfter: 25 }),
			activity({
				status: "WAITLISTED",
				level: "Iniciados",
				teams: [],
				replaces: [{ enrollmentId: "e", sport: "Futsal", level: "Infantis" }],
			}),
		);

		expect(await changes()).toEqual({
			Mensalidade: "25,00 €, sem alteração",
			"Lista de espera": "Perde o lugarMantém Futsal · Infantis",
			Email: "A encarregada de educação é avisada",
		});
	});

	it("keeps the athlete waiting for the activity it was to turn into", async () => {
		show(removalPreview(), activity({ waitingFor: { sport: "Futsal", level: "Iniciados" } }));

		expect(await changes()).toMatchObject({
			"Lista de espera": "Continua à espera de Futsal · Iniciados",
		});
	});

	it("says why it failed, and stays open", async () => {
		const onRemoved = show(removalPreview());
		vi.mocked(removeAthleteActivity).mockRejectedValue(new Error("Esta atividade já terminou."));

		await userEvent.click(await screen.findByRole("button", { name: "Remover atividade" }));

		expect(await screen.findByRole("alert")).toBeInTheDocument();
		expect(onRemoved).not.toHaveBeenCalled();
	});
});
