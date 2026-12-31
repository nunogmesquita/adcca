import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	type AthleteActivities,
	fetchActivityChoices,
	fetchActivityRemoval,
	fetchAthleteActivities,
	removeAthleteActivity,
} from "@/api/athleteActivities";
import type { AthleteDetail } from "@/api/athletes";
import { ActivitiesSection } from "./ActivitiesSection";
import { activities, activity, choices, MARTIM, removalPreview } from "./activityFixtures";

vi.mock("@/api/athleteActivities", async (original) => ({
	...(await original<typeof import("@/api/athleteActivities")>()),
	fetchActivityChoices: vi.fn(),
	fetchActivityRemoval: vi.fn(),
	fetchAthleteActivities: vi.fn(),
	removeAthleteActivity: vi.fn(),
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const voleibol = activity({
	enrollmentId: "enr-voleibol",
	activityId: "voleibol-infantis",
	sport: "Voleibol",
	teams: [],
});

function show(list: AthleteActivities, athlete: AthleteDetail = MARTIM) {
	vi.mocked(fetchAthleteActivities).mockResolvedValue(list);
	const onChanged = vi.fn();
	render(<ActivitiesSection athlete={athlete} onChanged={onChanged} />);
	return onChanged;
}

describe("ActivitiesSection", () => {
	it("lists each activity with its own buttons", async () => {
		show(activities([activity(), voleibol]));

		expect(await screen.findByText("Futsal · Infantis")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Editar Voleibol · Infantis" })).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Adicionar atividade" })).toBeInTheDocument();
		expect(screen.queryByText(/^Época/)).not.toBeInTheDocument();
	});

	it("says when there is none, and still offers to add one", async () => {
		show(activities([]));

		expect(await screen.findByText("Sem atividades nesta época.")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Adicionar atividade" })).toBeInTheDocument();
	});

	it("puts a heading per season once one is for a later season", async () => {
		show(
			activities([activity(), activity({ enrollmentId: "next", season: "2027/2028" })], {
				seasons: ["2026/2027", "2027/2028"],
			}),
		);

		expect(await screen.findByRole("heading", { name: "Época 2026/2027" })).toBeInTheDocument();
		expect(screen.getByRole("heading", { name: "Época 2027/2028" })).toBeInTheDocument();
	});

	it("changes nothing for an archived athlete, who has to be restored first", async () => {
		show(activities(), { ...MARTIM, deletedAt: "2026-12-01T10:00:00Z" });

		expect(await screen.findByText("Futsal · Infantis")).toBeInTheDocument();
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});

	it("opens the dialog to add one, and the one of the activity picked", async () => {
		vi.mocked(fetchActivityChoices).mockResolvedValue(choices());
		show(activities());

		await userEvent.click(await screen.findByRole("button", { name: "Adicionar atividade" }));
		expect(screen.getByRole("dialog", { name: "Adicionar atividade" })).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));

		await userEvent.click(screen.getByRole("button", { name: "Editar Futsal · Infantis" }));
		expect(screen.getByRole("dialog", { name: "Editar Futsal · Infantis" })).toBeInTheDocument();
	});

	it("shows the list as it is after a removal, and tells the page", async () => {
		// Given
		vi.mocked(fetchActivityRemoval).mockResolvedValue(removalPreview());
		vi.mocked(removeAthleteActivity).mockResolvedValue();
		const onChanged = show(activities([activity(), voleibol]));
		await userEvent.click(
			await screen.findByRole("button", { name: "Remover Voleibol · Infantis" }),
		);
		vi.mocked(fetchAthleteActivities).mockResolvedValue(activities());

		// When
		await userEvent.click(await screen.findByRole("button", { name: "Remover atividade" }));

		// Then
		await waitFor(() => expect(screen.queryByText("Voleibol · Infantis")).not.toBeInTheDocument());
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
		expect(onChanged).toHaveBeenCalledOnce();
	});

	it("offers to try again when the list does not load", async () => {
		vi.mocked(fetchAthleteActivities).mockRejectedValueOnce(new Error("offline"));
		render(<ActivitiesSection athlete={MARTIM} onChanged={vi.fn()} />);
		const retry = await screen.findByRole("button", { name: "Tentar de novo" });
		vi.mocked(fetchAthleteActivities).mockResolvedValue(activities());

		await userEvent.click(retry);

		expect(await screen.findByText("Futsal · Infantis")).toBeInTheDocument();
	});
});
