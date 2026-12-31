import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type AthleteEventType, fetchAthleteHistory } from "@/api/athleteLifecycle";
import { AthleteHistorySection } from "./AthleteHistorySection";

vi.mock("@/api/athleteLifecycle", () => ({ fetchAthleteHistory: vi.fn() }));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("AthleteHistorySection", () => {
	it("names what happened, why and who did it", async () => {
		vi.mocked(fetchAthleteHistory).mockResolvedValue([
			{
				type: "RESTORED",
				reason: null,
				actor: "parent:ana@example.com",
				details: null,
				createdAt: "2026-10-24T10:00:00Z",
			},
			{
				type: "ARCHIVED",
				reason: "ADMIN_ARCHIVED",
				actor: "admin:sec@adcca.pt",
				details: null,
				createdAt: "2026-10-01T10:00:00Z",
			},
			{
				type: "ARCHIVED",
				reason: "NO_LIVE_ENROLLMENTS",
				actor: "system",
				details: null,
				createdAt: "2026-09-01T10:00:00Z",
			},
		]);

		render(<AthleteHistorySection athleteId="a-1" athleteGender="F" />);

		expect(await screen.findByText("Reposta")).toBeInTheDocument();
		expect(screen.getByText("Encarregado de educação (ana@example.com)")).toBeInTheDocument();
		expect(screen.getByText("Arquivada · pela secretaria")).toBeInTheDocument();
		expect(screen.getByText("Secretaria (sec@adcca.pt)")).toBeInTheDocument();
		expect(screen.getByText("Automático")).toBeInTheDocument();
	});

	it("names the activities added, changed and removed", async () => {
		// Given
		const event = (
			type: AthleteEventType,
			details: Record<string, string | null>,
			day: number,
		) => ({
			type,
			reason: null,
			actor: "admin:sec@adcca.pt",
			details: { season: "2026/2027", ...details },
			createdAt: `2026-12-0${day}T10:00:00Z`,
		});
		const futsal = "Futsal · Infantis";
		vi.mocked(fetchAthleteHistory).mockResolvedValue([
			event("ACTIVITY_REMOVED", { activity: "Voleibol · Infantis" }, 5),
			event("ACTIVITY_CHANGED", { from: futsal, to: "Futsal · Iniciados" }, 4),
			event("ACTIVITY_CHANGED", { activity: futsal, teamsFrom: null, teamsTo: "Infantis A" }, 3),
			event("ACTIVITY_ADDED", { activity: futsal }, 2),
			event("ACTIVITY_ADDED", { activity: "Xadrez · Todos", waitlisted: "true" }, 1),
		]);

		// When
		render(<AthleteHistorySection athleteId="a-1" athleteGender="M" />);

		// Then
		expect(
			await screen.findByText("Atividade removida: Voleibol · Infantis (2026/2027)"),
		).toBeInTheDocument();
		for (const title of [
			"Atividade alterada: Futsal · Infantis → Futsal · Iniciados (2026/2027)",
			"Equipas alteradas em Futsal · Infantis (2026/2027): nenhuma → Infantis A",
			"Atividade adicionada: Futsal · Infantis (2026/2027)",
			"Atividade adicionada: Xadrez · Todos (2026/2027, em lista de espera)",
		]) {
			expect(screen.getByText(title)).toBeInTheDocument();
		}
	});

	it("still says what happened once the details were erased", async () => {
		vi.mocked(fetchAthleteHistory).mockResolvedValue([
			{
				type: "ACTIVITY_ADDED",
				reason: null,
				actor: "admin:sec@adcca.pt",
				details: null,
				createdAt: "2026-12-01T10:00:00Z",
			},
		]);
		render(<AthleteHistorySection athleteId="a-1" athleteGender="M" />);
		expect(await screen.findByText("Atividade adicionada")).toBeInTheDocument();
	});

	it("says when there is no history", async () => {
		vi.mocked(fetchAthleteHistory).mockResolvedValue([]);
		render(<AthleteHistorySection athleteId="a-1" athleteGender="F" />);
		expect(await screen.findByText("Sem alterações registadas.")).toBeInTheDocument();
	});
});
