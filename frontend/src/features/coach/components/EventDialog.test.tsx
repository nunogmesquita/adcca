import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { training } from "./calendarFixtures";
import { EventDialog } from "./EventDialog";

afterEach(cleanup);

const defaults = { date: "2026-10-13", location: "Pavilhão" };

function show(props: Partial<React.ComponentProps<typeof EventDialog>> = {}) {
	const onSave = vi.fn().mockResolvedValue(undefined);
	const onDelete = vi.fn().mockResolvedValue(undefined);
	render(
		<EventDialog
			event={null}
			defaults={defaults}
			onSave={onSave}
			onDelete={onDelete}
			onClose={vi.fn()}
			{...props}
		/>,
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

	it("shows our team beside the opponent, first at home and second away", async () => {
		show({ teamName: "Iniciados A" });
		await userEvent.selectOptions(screen.getAllByRole("combobox")[0] as HTMLElement, "GAME");
		const order = () =>
			screen
				.getAllByText(/^(A nossa equipa|Adversário)/)
				.map((label) => label.textContent?.replace(/\W*$/, ""));
		expect(screen.getByText("Iniciados A")).toBeInTheDocument();
		expect(order()).toEqual(["A nossa equipa", "Adversário"]);

		await userEvent.selectOptions(screen.getByRole("combobox", { name: /Local/ }), "AWAY");
		expect(order()).toEqual(["Adversário", "A nossa equipa"]);
	});

	it("keeps a game to one place and no title, as the opponent already names it", async () => {
		const { onSave } = show({ defaults: { date: "2026-10-13", location: null } });
		await userEvent.selectOptions(screen.getAllByRole("combobox")[0] as HTMLElement, "GAME");
		expect(screen.queryByRole("textbox", { name: /Título/ })).not.toBeInTheDocument();
		expect(screen.queryByLabelText("Pavilhão")).not.toBeInTheDocument();
		expect(screen.getAllByLabelText(/Local/)).toHaveLength(2); // the Casa/Fora choice and the place
		await userEvent.type(screen.getByRole("textbox", { name: /Adversário/ }), "Académico");
		await userEvent.type(screen.getByRole("textbox", { name: "Local" }), "Pavilhão de Braga");
		await userEvent.click(screen.getByRole("button", { name: "Guardar evento" }));
		const saved = onSave.mock.calls[0]?.[0];
		expect(saved.title).toBeNull();
		expect(saved.location).toBe("Pavilhão de Braga");
		expect(saved.game.venue).toBe("Pavilhão de Braga");
	});

	it("asks a game only for its start, and keeps it 90 minutes", async () => {
		const { onSave } = show();
		await userEvent.selectOptions(screen.getAllByRole("combobox")[0] as HTMLElement, "GAME");
		expect(screen.queryByLabelText(/Fim/)).not.toBeInTheDocument();
		await userEvent.type(screen.getByRole("textbox", { name: /Adversário/ }), "Académico");
		await userEvent.click(screen.getByRole("button", { name: "Guardar evento" }));
		expect(onSave).toHaveBeenCalledWith(
			expect.objectContaining({
				type: "GAME",
				startsAt: "2026-10-13T17:00:00.000Z",
				endsAt: "2026-10-13T18:30:00.000Z",
			}),
		);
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
			defaults: { date: "2026-10-17", location: "Pavilhão", competition: "Distrital" },
		});
		await userEvent.selectOptions(screen.getAllByRole("combobox")[0] as HTMLElement, "GAME");
		const save = screen.getByRole("button", { name: "Guardar evento" });
		expect(save).toBeDisabled();
		await userEvent.type(screen.getByRole("textbox", { name: /Adversário/ }), "Académico");
		await userEvent.click(save);
		expect(onSave).toHaveBeenCalledWith(
			expect.objectContaining({
				type: "GAME",
				game: expect.objectContaining({
					opponent: "Académico",
					competition: "Distrital",
					halfMinutes: 25,
					homeAway: "HOME",
				}),
			}),
		);
	});

	it("makes an official game the team's competition, and a friendly none", async () => {
		const competition = { competitionName: "Campeonato Distrital", serie: 2 };
		const { onSave } = show({ competition });
		await userEvent.selectOptions(screen.getAllByRole("combobox")[0] as HTMLElement, "GAME");
		await userEvent.type(screen.getByRole("textbox", { name: /Adversário/ }), "Académico");
		await userEvent.click(screen.getByRole("button", { name: "Guardar evento" }));
		expect(onSave.mock.calls[0]?.[0].game).toMatchObject({
			official: true,
			competition: "Campeonato Distrital",
			serie: "2",
		});

		onSave.mockClear();
		await userEvent.selectOptions(screen.getByLabelText(/Tipo de jogo/), "friendly");
		await userEvent.click(screen.getByRole("button", { name: "Guardar evento" }));
		expect(onSave.mock.calls[0]?.[0].game).toMatchObject({
			official: false,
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
			game: {
				homeAway: "AWAY",
				opponent: "Académico",
				competition: null,
				official: false,
				serie: null,
				round: null,
				venue: null,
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
		show({ event });
		expect(screen.getByDisplayValue("Académico")).toBeInTheDocument();
		expect(screen.getByLabelText(/Tipo de jogo/)).toHaveValue("friendly");
	});
});
