import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TeamEvent } from "@/api/coachCalendar";
import { TrainingDialog } from "./TrainingDialog";

afterEach(cleanup);

const training: TeamEvent = {
	id: "e1",
	type: "TRAINING",
	title: "Ensaio",
	startsAt: "2026-12-18T17:15:00Z",
	endsAt: "2026-12-18T18:15:00Z",
	location: "Ginásio Pequeno",
	notes: "Trazer fitas",
	version: 3,
	utNumber: null,
	seriesId: "s1",
};
const defaults = {
	date: "2027-01-08",
	start: "17:15",
	end: "18:15",
	location: "Ginásio Pequeno",
	repeatUntil: "2027-07-31",
};

function show(of: TeamEvent | null) {
	const onSave = vi.fn().mockResolvedValue(undefined);
	const onDelete = vi.fn().mockResolvedValue(undefined);
	render(
		<TrainingDialog
			training={of}
			defaults={defaults}
			onSave={onSave}
			onDelete={onDelete}
			onClose={vi.fn()}
		/>,
	);
	return { onSave, onDelete };
}

describe("TrainingDialog", () => {
	it("changes only this training, keeping its title and notes", async () => {
		const { onSave } = show(training);
		const place = screen.getByRole("textbox", { name: "Local" });
		await userEvent.clear(place);
		await userEvent.type(place, "Pavilhão");
		await userEvent.click(screen.getByRole("button", { name: "Guardar alterações" }));
		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith({
				type: "TRAINING",
				title: "Ensaio",
				startsAt: "2026-12-18T17:15:00.000Z",
				endsAt: "2026-12-18T18:15:00.000Z",
				location: "Pavilhão",
				notes: "Trazer fitas",
				version: 3,
				scope: "ONE",
			}),
		);
	});

	it("creates one on the day given, once unless the coach repeats it", async () => {
		const { onSave } = show(null);
		expect(screen.queryByRole("button", { name: "Apagar treino" })).toBeNull();
		await userEvent.click(screen.getByRole("button", { name: "Criar treino" }));
		await waitFor(() => expect(onSave).toHaveBeenCalled());
		expect(onSave.mock.calls[0]?.[0]).toMatchObject({ startsAt: "2027-01-08T17:15:00.000Z" });
		expect(onSave.mock.calls[0]?.[0]).not.toHaveProperty("repeatWeeklyUntil");
	});

	it("says how many presences go with a recorded training before deleting it", async () => {
		const { onDelete } = show({ ...training, attendance: { present: 9, total: 12 } });
		await userEvent.click(screen.getByRole("button", { name: "Apagar treino" }));
		const confirm = await screen.findByRole("dialog", { name: "Apagar treino?" });
		expect(confirm).toHaveTextContent("perdem-se as presenças de 12 atletas");
		expect(onDelete).not.toHaveBeenCalled();
		await userEvent.click(within(confirm).getByRole("button", { name: "Apagar treino" }));
		await waitFor(() => expect(onDelete).toHaveBeenCalledOnce());
	});

	it("shows why it could not be saved, and stays open", async () => {
		const { onSave } = show(training);
		onSave.mockRejectedValue(new Error("Alguém guardou primeiro"));
		await userEvent.click(screen.getByRole("button", { name: "Guardar alterações" }));
		expect(await screen.findByText("Alguém guardou primeiro")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Guardar alterações" })).toBeEnabled();
	});
});
