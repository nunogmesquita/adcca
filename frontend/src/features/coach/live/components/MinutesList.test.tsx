import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MinutesList } from "./MinutesList";

afterEach(cleanup);

const rui = { id: "a", name: "Rui", jerseyNumber: 4 };
const pedro = { id: "b", name: "Pedro", jerseyNumber: 5 };
const tiago = { id: "c", name: "Tiago", jerseyNumber: 6 };

describe("MinutesList", () => {
	it("lists everyone least played first, tags who was sent off or hurt, and shows each half", () => {
		render(
			<MinutesList
				title="Minutos por jogador"
				columns={["1.ª", "2.ª", "Total"]}
				rows={[
					{ player: rui, seconds: [600, 300, 900], injured: true },
					{ player: pedro, seconds: [0, 0, 0] },
					{ player: tiago, seconds: [200, 0, 200], sentOff: true },
				]}
			/>,
		);
		const rows = screen.getAllByRole("listitem").map((row) => row.textContent);
		expect(rows[0]).toContain("Pedro");
		expect(rows[1]).toContain("Tiago");
		expect(rows[1]).toContain("Expulso");
		expect(rows[2]).toContain("Lesão");
		expect(rows[2]).toContain("10:0005:0015:00");
		expect(screen.getByText("5 · Pedro").className).toContain("danger");
	});
});
