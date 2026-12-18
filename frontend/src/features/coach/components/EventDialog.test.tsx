import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TeamCompetition } from "@/api/coachTeams";
import type { OpponentClub } from "@/api/opponentClubs";
import { training } from "./calendarFixtures";
import { EventDialog } from "./EventDialog";

const { academico } = vi.hoisted(() => ({
	academico: {
		id: "c1",
		name: "Académico",
		initials: "AC",
		crestUrl: null,
		pavilionName: "Pavilhão de Braga",
		pavilionMapsUrl: null,
		games: 0,
		updatedByName: null,
		updatedAt: null,
	} satisfies OpponentClub,
}));

vi.mock("@/api/opponentClubs", () => ({
	fetchClubs: vi.fn().mockResolvedValue([academico]),
	createClub: vi.fn(),
}));

afterEach(cleanup);

/** Types into the club search and picks the club with this name. */
async function pickClub(name: string) {
	await userEvent.type(screen.getByRole("searchbox", { name: /Adversário/ }), name.slice(0, 4));
	await userEvent.click(await screen.findByRole("button", { name: new RegExp(name) }));
}

const defaults = { date: "2026-10-13", location: "Pavilhão" };

const league: TeamCompetition = {
	id: "serie",
	name: "Campeonato Distrital",
	phase: "1.ª Série",
	kind: "LEAGUE",
	resultsUrl: null,
	position: null,
	games: 0,
	table: null,
};

function show(props: Partial<React.ComponentProps<typeof EventDialog>> = {}) {
	const onSave = vi.fn().mockResolvedValue(undefined);
	const onDelete = vi.fn().mockResolvedValue(undefined);
	render(
		<MemoryRouter>
			<EventDialog
				event={null}
				defaults={defaults}
				onSave={onSave}
				onDelete={onDelete}
				onClose={vi.fn()}
				{...props}
			/>
		</MemoryRouter>,
	);
	return { onSave, onDelete };
}

describe("EventDialog", () => {
	it("starts a new event on the picked day, as a training at the usual place", async () => {
		const { onSave } = show();
		expect(screen.getByDisplayValue("Pavilhão")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Guardar evento" }));
		// 18:00-19:30 Lisbon time on 13 October (summer time) is 17:00-18:30 UTC.
		expect(onSave).toHaveBeenCalledWith({
			type: "TRAINING",
			title: null,
			startsAt: "2026-10-13T17:00:00.000Z",
			endsAt: "2026-10-13T18:30:00.000Z",
			location: "Pavilhão",
			notes: null,
			version: undefined,
		});
	});

	it("saves another kind of event with a title", async () => {
		const { onSave } = show();
		await userEvent.selectOptions(screen.getByRole("combobox"), "MEETING_PARENTS");
		await userEvent.type(screen.getByRole("textbox", { name: /Título/ }), "Reunião de pais");
		await userEvent.click(screen.getByRole("button", { name: "Guardar evento" }));
		expect(onSave).toHaveBeenCalledWith(
			expect.objectContaining({ type: "MEETING_PARENTS", title: "Reunião de pais" }),
		);
	});

	it("asks only the opponent, never our own team, and no status for a new game", async () => {
		show();
		await userEvent.selectOptions(screen.getAllByRole("combobox")[0] as HTMLElement, "GAME");
		expect(screen.queryByText("A nossa equipa")).toBeNull();
		expect(screen.getByText(/^Adversário/)).toBeInTheDocument();
		expect(screen.queryByLabelText(/Estado/)).toBeNull();
	});

	it("keeps a game to no title, at home in the club's pavilion and away at the opponent's", async () => {
		const { onSave } = show({ defaults: { date: "2026-10-13", location: null } });
		await userEvent.selectOptions(screen.getAllByRole("combobox")[0] as HTMLElement, "GAME");
		expect(screen.queryByRole("textbox", { name: /Título/ })).not.toBeInTheDocument();
		expect(screen.getByText("Pavilhão do Colégio das Caldinhas")).toBeInTheDocument();
		await pickClub("Académico");
		await userEvent.selectOptions(screen.getByRole("combobox", { name: /Local/ }), "AWAY");
		// Picked at home, the club's pavilion still waits for the away game.
		expect(screen.getByRole("textbox", { name: /Pavilhão/ })).toHaveValue("Pavilhão de Braga");
		await userEvent.click(screen.getByRole("button", { name: "Guardar evento" }));
		const saved = onSave.mock.calls[0]?.[0];
		expect(saved.title).toBeNull();
		expect(saved.location).toBeNull();
		expect(saved.game).toMatchObject({
			homeAway: "AWAY",
			opponentClubId: "c1",
			venue: "Pavilhão de Braga",
		});
	});

	it("asks a game only for its start, leaving its length to the server", async () => {
		const { onSave } = show();
		await userEvent.selectOptions(screen.getAllByRole("combobox")[0] as HTMLElement, "GAME");
		expect(screen.queryByLabelText(/Fim/)).not.toBeInTheDocument();
		await pickClub("Académico");
		await userEvent.click(screen.getByRole("button", { name: "Guardar evento" }));
		expect(onSave).toHaveBeenCalledWith(
			expect.objectContaining({
				type: "GAME",
				startsAt: "2026-10-13T17:00:00.000Z",
				timeTbd: false,
			}),
		);
	});

	it("keeps a game without a known time at noon, with no time field", async () => {
		const { onSave } = show();
		await userEvent.selectOptions(screen.getAllByRole("combobox")[0] as HTMLElement, "GAME");
		await pickClub("Académico");
		await userEvent.click(screen.getByRole("checkbox", { name: "Hora por confirmar" }));
		expect(screen.queryByLabelText(/Início/)).not.toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Guardar evento" }));
		// Noon in Lisbon on 13 October (summer time) is 11:00 UTC.
		expect(onSave).toHaveBeenCalledWith(
			expect.objectContaining({ startsAt: "2026-10-13T11:00:00.000Z", timeTbd: true }),
		);
	});

	it("will not save a game until a club is picked, and says so", async () => {
		const { onSave } = show();
		await userEvent.selectOptions(screen.getAllByRole("combobox")[0] as HTMLElement, "GAME");
		await userEvent.click(screen.getByRole("button", { name: "Guardar evento" }));
		expect(screen.getByText("Escolha o clube adversário.")).toBeInTheDocument();
		expect(onSave).not.toHaveBeenCalled();
	});

	it("will not save an event that ends before it starts", async () => {
		const { onSave } = show();
		const end = screen.getByLabelText(/Fim/);
		await userEvent.clear(end);
		await userEvent.type(end, "17:00");
		expect(screen.getByText("O fim tem de ser depois do início.")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Guardar evento" })).toBeDisabled();
		expect(onSave).not.toHaveBeenCalled();
	});

	it("repeats a new event every week until the season's end, unless changed", async () => {
		const { onSave } = show({ defaults: { ...defaults, repeatUntil: "2027-07-31" } });
		expect(screen.queryByLabelText(/Até/)).not.toBeInTheDocument();
		await userEvent.click(screen.getByRole("checkbox", { name: "Repetir todas as semanas" }));
		expect(screen.getByLabelText(/Até/)).toHaveValue("2027-07-31");
		await userEvent.click(screen.getByRole("button", { name: "Guardar evento" }));
		expect(onSave).toHaveBeenCalledWith(
			expect.objectContaining({ repeatWeeklyUntil: "2027-07-31" }),
		);
	});

	it("will not repeat until a day before the event", async () => {
		const { onSave } = show({ defaults: { ...defaults, repeatUntil: "2026-10-01" } });
		await userEvent.click(screen.getByRole("checkbox", { name: "Repetir todas as semanas" }));
		expect(screen.getByText("O último dia não pode ser antes do primeiro.")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Guardar evento" })).toBeDisabled();
		expect(onSave).not.toHaveBeenCalled();
	});

	it("offers no repeat for a game or an existing event", async () => {
		show({ event: training("a", "2026-10-13", 1) });
		expect(screen.queryByRole("checkbox", { name: "Repetir todas as semanas" })).toBeNull();
		cleanup();
		show();
		await userEvent.selectOptions(screen.getByRole("combobox"), "GAME");
		expect(screen.queryByRole("checkbox", { name: "Repetir todas as semanas" })).toBeNull();
	});

	it("asks whether a change to a weekly event reaches the following ones", async () => {
		const event = { ...training("a", "2026-10-13", 1), seriesId: "s1" };
		const { onSave } = show({ event });
		await userEvent.click(screen.getByRole("button", { name: "Guardar evento" }));
		expect(screen.getByText("Alterar o evento repetido")).toBeInTheDocument();
		expect(onSave).not.toHaveBeenCalled();
		await userEvent.click(screen.getByRole("button", { name: "Este e os seguintes" }));
		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ scope: "FOLLOWING" })),
		);
	});

	it("deletes only this weekly event when asked", async () => {
		const event = { ...training("a", "2026-10-13", 1), seriesId: "s1" };
		const { onDelete } = show({ event });
		await userEvent.click(screen.getByRole("button", { name: "Desmarcar evento" }));
		expect(screen.getByText("Desmarcar o evento repetido")).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Só este" }));
		await waitFor(() => expect(onDelete).toHaveBeenCalledWith("ONE"));
	});

	it("edits an existing event in Lisbon time and sends its version back", async () => {
		const event = training("a", "2026-12-15", 3, { version: 4 });
		const { onSave } = show({ event });
		// 17:00Z in December is 17:00 in Lisbon (winter time).
		expect(screen.getByLabelText(/Início/)).toHaveValue("17:00");
		await userEvent.click(screen.getByRole("button", { name: "Guardar evento" }));
		expect(onSave).toHaveBeenCalledWith(
			expect.objectContaining({ startsAt: "2026-12-15T17:00:00.000Z", version: 4 }),
		);
	});

	it("shows why saving failed and stays open", async () => {
		show({ onSave: vi.fn().mockRejectedValue(new Error("Este evento foi alterado por Rui.")) });
		await userEvent.click(screen.getByRole("button", { name: "Guardar evento" }));
		expect(await screen.findByText("Este evento foi alterado por Rui.")).toBeInTheDocument();
	});

	it("only offers to cancel an existing event, and asks first", async () => {
		const { onDelete } = show();
		expect(screen.queryByRole("button", { name: "Desmarcar evento" })).not.toBeInTheDocument();
		cleanup();
		const shown = show({ event: training("a", "2026-10-13", 1) });
		await userEvent.click(screen.getByRole("button", { name: "Desmarcar evento" }));
		expect(screen.getByText("Desmarcar este evento?")).toBeInTheDocument();
		expect(shown.onDelete).not.toHaveBeenCalled();
		await userEvent.click(
			screen.getByRole("button", { name: "Desmarcar evento", description: "" }),
		);
		await waitFor(() => expect(shown.onDelete).toHaveBeenCalled());
		expect(onDelete).not.toHaveBeenCalled();
	});

	it("closes as it opens the training's attendance, so it doesn't linger over the sheet", async () => {
		const onClose = vi.fn();
		render(
			<MemoryRouter>
				<EventDialog
					event={training("a", "2026-10-13", 1)}
					defaults={defaults}
					onSave={vi.fn()}
					onClose={onClose}
					attendanceHref="/treinador/equipas/t1/presencas/a"
				/>
			</MemoryRouter>,
		);
		expect(screen.getByRole("button", { name: "Cancelar" })).toBeInTheDocument();
		await userEvent.click(screen.getByRole("link", { name: /Presenças|presenças/ }));
		expect(onClose).toHaveBeenCalled();
	});

	it("asks for the game's details when the event is a game, and sends them", async () => {
		const { onSave } = show({
			defaults: { date: "2026-10-17", location: "Pavilhão", competitionId: "serie" },
			competitions: [league],
		});
		await userEvent.selectOptions(screen.getAllByRole("combobox")[0] as HTMLElement, "GAME");
		await pickClub("Académico");
		await userEvent.click(screen.getByRole("button", { name: "Guardar evento" }));
		expect(onSave).toHaveBeenCalledWith(
			expect.objectContaining({
				type: "GAME",
				game: expect.objectContaining({
					opponentClubId: "c1",
					status: "SCHEDULED",
					competitionId: "serie",
					halfMinutes: 25,
					homeAway: "HOME",
				}),
			}),
		);
	});

	it("puts an official game on the picked competition, and a friendly on none", async () => {
		const { onSave } = show({
			defaults: { date: "2026-10-17", location: "Pavilhão", competitionId: "serie" },
			competitions: [league],
		});
		await userEvent.selectOptions(screen.getAllByRole("combobox")[0] as HTMLElement, "GAME");
		await pickClub("Académico");
		await userEvent.click(screen.getByRole("button", { name: "Guardar evento" }));
		expect(onSave.mock.calls[0]?.[0].game).toMatchObject({
			official: true,
			competitionId: "serie",
		});

		onSave.mockClear();
		await userEvent.selectOptions(screen.getByLabelText(/Tipo de jogo/), "friendly");
		await userEvent.click(screen.getByRole("button", { name: "Guardar evento" }));
		expect(onSave.mock.calls[0]?.[0].game).toMatchObject({
			official: false,
			competitionId: null,
			competition: null,
			serie: null,
			round: null,
		});
	});

	it("does not send game details for other kinds of event", async () => {
		const { onSave } = show();
		await userEvent.click(screen.getByRole("button", { name: "Guardar evento" }));
		expect(onSave.mock.calls[0]?.[0]).not.toHaveProperty("game");
	});

	it("opens an existing game with its details", () => {
		const event = training("g", "2026-10-17", 0, {
			type: "GAME",
			utNumber: null,
			updatedByName: "Direção",
			game: {
				homeAway: "AWAY",
				opponent: "Académico",
				opponentClubId: "c1",
				opponentInitials: "AC",
				opponentCrestUrl: null,
				status: "SCHEDULED",
				competition: null,
				official: false,
				serie: null,
				round: null,
				venue: "Pavilhão de Braga",
				venueMapsUrl: null,
				mapsLink: null,
				halfMinutes: 30,
				recordPlayers: false,
				result: {
					goalsFor: null,
					goalsAgainst: null,
					extraTimeFor: null,
					extraTimeAgainst: null,
					penaltiesFor: null,
					penaltiesAgainst: null,
				},
				externalSource: null,
				externalId: null,
			},
		});
		show({ event, liveHref: "/treinador/equipas/t1/jogos/g/ao-vivo" });
		expect(screen.getByRole("link", { name: /Abrir jogo ao vivo/ })).toHaveAttribute(
			"href",
			"/treinador/equipas/t1/jogos/g/ao-vivo",
		);
		expect(screen.getByText("Académico")).toBeInTheDocument();
		expect(screen.getByRole("textbox", { name: /Pavilhão/ })).toHaveValue("Pavilhão de Braga");
		expect(screen.getByLabelText(/Tipo de jogo/)).toHaveValue("friendly");
		expect(screen.getByText("Alterado por Direção")).toBeInTheDocument();
	});

	it("asks for a typed word before deleting a game that already has a call-up", async () => {
		const event = training("g", "2026-10-17", 0, {
			type: "GAME",
			utNumber: null,
			game: {
				homeAway: "HOME",
				opponent: "Académico",
				opponentClubId: "c1",
				opponentInitials: "AC",
				opponentCrestUrl: null,
				status: "SCHEDULED",
				competition: null,
				official: true,
				serie: null,
				round: null,
				venue: null,
				venueMapsUrl: null,
				mapsLink: null,
				halfMinutes: 25,
				recordPlayers: true,
				result: {
					goalsFor: null,
					goalsAgainst: null,
					extraTimeFor: null,
					extraTimeAgainst: null,
					penaltiesFor: null,
					penaltiesAgainst: null,
				},
				externalSource: null,
				externalId: null,
			},
		});
		const loadAtStake = vi
			.fn()
			.mockResolvedValue({ calledUp: 12, liveEvents: 0, efforts: 0, media: 0, any: true });
		const { onDelete } = show({ event, loadAtStake });
		await userEvent.click(screen.getByRole("button", { name: "Desmarcar evento" }));
		expect(await screen.findByText(/convocatória com 12 atletas/)).toBeInTheDocument();
		const confirm = screen.getByRole("button", { name: "Apagar jogo" });
		expect(confirm).toBeDisabled();
		await userEvent.type(screen.getByRole("textbox"), "APAGAR");
		await userEvent.click(confirm);
		await waitFor(() => expect(onDelete).toHaveBeenCalled());
	});
});
