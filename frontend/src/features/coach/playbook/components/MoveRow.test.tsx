import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { testMove } from "../testPlaybook";
import { MoveRow } from "./MoveRow";

afterEach(cleanup);

describe("MoveRow", () => {
	it("numbers the move as printed, marks a team's own copy, and reorders", async () => {
		const onDown = vi.fn();
		render(
			<MemoryRouter>
				<ol>
					<MoveRow
						move={testMove({ forkedFromId: "m0" })}
						number="4.1"
						to="/m1"
						first
						last={false}
						onUp={() => {}}
						onDown={onDown}
						onRemove={() => {}}
					/>
				</ol>
			</MemoryRouter>,
		);
		expect(screen.getByText("4.1")).toBeTruthy();
		expect(screen.getByText("Versão desta equipa")).toBeTruthy();
		expect(screen.getByText("2 passos")).toBeTruthy();
		expect(
			screen.getByRole("button", { name: "Subir Jogo direto no pivô" }).hasAttribute("disabled"),
		).toBe(true);
		await userEvent.click(screen.getByRole("button", { name: "Descer Jogo direto no pivô" }));
		expect(onDown).toHaveBeenCalled();
	});
});
