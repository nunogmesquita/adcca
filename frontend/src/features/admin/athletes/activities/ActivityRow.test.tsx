import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AthleteActivity } from "@/api/athleteActivities";
import { ActivityRow } from "./ActivityRow";
import { activity, team } from "./activityFixtures";

afterEach(cleanup);

const show = (row: AthleteActivity) =>
	render(
		<ul>
			<ActivityRow activity={row} />
		</ul>,
	);

describe("ActivityRow", () => {
	it("names the activity, its state and every team with its number and position", () => {
		show(
			activity({
				teams: [
					team({ position: "PIVOT" }),
					team({ teamId: "t2", name: "Iniciados", jerseyNumber: null, playsUp: true }),
				],
			}),
		);

		expect(screen.getByText("Futsal · Infantis")).toBeInTheDocument();
		expect(screen.getByText("Ativa")).toBeInTheDocument();
		expect(screen.getByText("Infantis A, nº 7, pivô · Iniciados (joga acima)")).toBeInTheDocument();
	});

	it("says when the team is still to be chosen", () => {
		show(activity({ teams: [] }));

		expect(screen.getByText("Equipa por escolher")).toBeInTheDocument();
	});

	it("says what an activity turns into once there is a place", () => {
		show(activity({ waitingFor: { sport: "Futsal", level: "Iniciados" } }));

		expect(
			screen.getByText("Infantis A, nº 7. Passa para Iniciados quando houver vaga."),
		).toBeInTheDocument();
	});

	it("says what a waiting activity is for", () => {
		show(activity({ status: "WAITLISTED", teams: [] }));
		expect(screen.getByText("Sem equipa até haver vaga")).toBeInTheDocument();
		cleanup();

		show(
			activity({
				status: "WAITLISTED",
				teams: [],
				level: "Iniciados",
				replaces: [{ enrollmentId: "e", sport: "Futsal", level: "Infantis" }],
			}),
		);
		expect(screen.getByText("Substitui Futsal · Infantis")).toBeInTheDocument();
	});

	it("has buttons named after the activity, only when it can change", async () => {
		const onEdit = vi.fn();
		const onRemove = vi.fn();
		render(
			<ul>
				<ActivityRow activity={activity()} onEdit={onEdit} onRemove={onRemove} />
			</ul>,
		);
		await userEvent.click(screen.getByRole("button", { name: "Editar Futsal · Infantis" }));
		await userEvent.click(screen.getByRole("button", { name: "Remover Futsal · Infantis" }));
		expect(onEdit).toHaveBeenCalledOnce();
		expect(onRemove).toHaveBeenCalledOnce();
		cleanup();

		show(activity());
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});
});
