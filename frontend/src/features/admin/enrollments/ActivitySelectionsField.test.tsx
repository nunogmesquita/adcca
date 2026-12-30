import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ActivitySelectionsField } from "./ActivitySelectionsField";

afterEach(cleanup);

const futsal = { id: "1", sport: "Futsal", level: "Petizes" };
const chess = { id: "2", sport: "Xadrez", level: "" };
const choices = {
	sports: ["Futsal", "Xadrez"],
	levelsBySport: { Futsal: ["Petizes"], Xadrez: ["Iniciação"] },
};

describe("ActivitySelectionsField", () => {
	it("clears the level when the sport changes, whose levels are others", async () => {
		const onChange = vi.fn();
		render(<ActivitySelectionsField value={[futsal]} onChange={onChange} {...choices} />);

		await userEvent.selectOptions(screen.getByLabelText(/^Modalidade/), "Xadrez");

		expect(onChange).toHaveBeenCalledExactlyOnceWith([{ id: "1", sport: "Xadrez", level: "" }]);
	});

	it("adds, fills and removes a row without touching the others", async () => {
		const onChange = vi.fn();
		render(<ActivitySelectionsField value={[futsal, chess]} onChange={onChange} {...choices} />);

		await userEvent.selectOptions(
			screen.getAllByLabelText(/^Escalão/)[1] as HTMLElement,
			"Iniciação",
		);
		expect(onChange).toHaveBeenLastCalledWith([futsal, { ...chess, level: "Iniciação" }]);
		await userEvent.click(screen.getAllByRole("button", { name: "Remover" })[0] as HTMLElement);
		expect(onChange).toHaveBeenLastCalledWith([chess]);
		await userEvent.click(screen.getByRole("button", { name: "Adicionar atividade" }));
		expect(onChange).toHaveBeenLastCalledWith([
			futsal,
			chess,
			expect.objectContaining({ sport: "", level: "" }),
		]);
	});

	it("keeps the last activity: an enrolment has at least one", () => {
		render(<ActivitySelectionsField value={[futsal]} onChange={vi.fn()} {...choices} />);

		expect(screen.queryByRole("button", { name: "Remover" })).toBeNull();
	});
});
