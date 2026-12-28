import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import type { TeamEvent } from "@/api/coachCalendar";
import { playedGame, training } from "./calendarFixtures";
import { EventMenuDialog } from "./EventMenuDialog";

const ut = training("a", "2026-10-13", 1);
const meeting = training("m", "2026-10-13", 0, {
	type: "MEETING_PARENTS",
	title: "Reunião",
	utNumber: null,
	notes: "Trazer cartão",
});

function show(events: TeamEvent[], readOnly = false) {
	const h = {
		onEdit: vi.fn(),
		onAdd: vi.fn(),
		onDelete: vi.fn().mockResolvedValue(undefined),
		loadAtStake: vi.fn().mockResolvedValue({ calledUp: 0, liveEvents: 0, media: 0 }),
		onClose: vi.fn(),
	};
	render(
		<MemoryRouter>
			<EventMenuDialog teamId="t" day="2026-10-13" events={events} readOnly={readOnly} {...h} />
		</MemoryRouter>,
	);
	return h;
}
const names = () => screen.getAllByRole("button").map((b) => b.textContent);
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));

describe("EventMenuDialog", () => {
	it("offers to edit, open, add another and delete a training", async () => {
		const h = show([ut]);
		for (const name of ["Editar", "Ver detalhes", "Adicionar outro evento", "Eliminar"]) {
			expect(screen.getByRole("button", { name })).toBeInTheDocument();
		}
		await press("Editar");
		expect(h.onEdit).toHaveBeenCalledWith(ut);
		await press("Adicionar outro evento");
		expect(h.onAdd).toHaveBeenCalledWith("2026-10-13");
	});

	it("deletes only after a second confirmation", async () => {
		const h = show([ut]);
		await press("Eliminar");
		expect(h.onDelete).not.toHaveBeenCalled();
		await press("Eliminar evento");
		expect(h.onDelete).toHaveBeenCalledWith(ut, "ONE");
	});

	it("asks which events of a weekly series to delete", async () => {
		const weekly = { ...ut, seriesId: "s" };
		const h = show([weekly]);
		await press("Eliminar");
		await press("Este e os seguintes");
		expect(h.onDelete).toHaveBeenCalledWith(weekly, "FOLLOWING");
	});

	it("looks at what goes with a game before deleting it", async () => {
		const h = show([playedGame(null, null)]);
		await press("Eliminar");
		await waitFor(() => expect(h.loadAtStake).toHaveBeenCalled());
		expect(h.onDelete).not.toHaveBeenCalled();
	});

	it("stays open and says why when it could not be deleted", async () => {
		const h = show([ut]);
		h.onDelete.mockRejectedValue(new Error("Sem ligação"));
		await press("Eliminar");
		await press("Eliminar evento");
		expect(await screen.findByText("Sem ligação")).toBeInTheDocument();
	});

	it("has no page to open for an event other than a training or a game, and shows its notes", () => {
		show([meeting]);
		expect(screen.queryByRole("button", { name: "Ver detalhes" })).toBeNull();
		expect(screen.getByText("Trazer cartão")).toBeInTheDocument();
	});

	it("lets a day's events be chosen first", async () => {
		show([ut, meeting]);
		await userEvent.click(screen.getByRole("button", { name: /Reunião/ }));
		expect(screen.getByRole("dialog", { name: "Reunião" })).toBeInTheDocument();
	});

	it("only opens the event when read-only", () => {
		show([ut], true);
		expect(names().filter(Boolean)).toEqual([expect.stringContaining("Ver detalhes")]);
	});
});
