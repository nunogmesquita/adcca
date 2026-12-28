import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { InjuredFields } from "./InjuredFields";

afterEach(cleanup);

const injury = { startedOn: "2026-12-01", note: "Entorse" };

describe("InjuredFields", () => {
	it("ticks, and asks for a note only when injured", async () => {
		const onChange = vi.fn();
		render(
			<InjuredFields value={{ injured: false, note: "" }} onChange={onChange} injury={null} />,
		);
		expect(screen.queryByLabelText("Nota (opcional)")).toBeNull();
		await userEvent.click(screen.getByRole("checkbox", { name: "Lesionado" }));
		expect(onChange).toHaveBeenCalledWith({ injured: true, note: "" });
	});

	it("says since when, and the trainings attended", () => {
		render(
			<InjuredFields
				value={{ injured: true, note: "Entorse" }}
				onChange={vi.fn()}
				injury={injury}
				attendance={{ sessions: 4, attended: 3, percent: 75 }}
			/>,
		);
		expect(screen.getByLabelText("Nota (opcional)")).toHaveValue("Entorse");
		expect(screen.getByText("Desde 01/12/2026")).toBeInTheDocument();
		expect(screen.getByText("Presente em 75% dos treinos (3 de 4)")).toBeInTheDocument();
	});

	it("only shows it to who may not change it, and only the attendance to who may not see it", () => {
		const value = { injured: true, note: "Entorse" };
		const none = { sessions: 0, attended: 0, percent: null };
		const { rerender } = render(
			<InjuredFields value={value} onChange={vi.fn()} injury={injury} editing={false} />,
		);
		expect(screen.queryByRole("checkbox")).toBeNull();
		expect(screen.getByText("Sim")).toBeInTheDocument();
		rerender(
			<InjuredFields
				value={value}
				onChange={vi.fn()}
				injury={injury}
				showInjury={false}
				attendance={none}
			/>,
		);
		expect(screen.queryByText("Lesionado")).toBeNull();
		expect(screen.getByText("Ainda sem treinos com presenças registadas.")).toBeInTheDocument();
	});
});
