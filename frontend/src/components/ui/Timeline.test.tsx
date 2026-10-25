import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Timeline } from "./Timeline";

afterEach(cleanup);

describe("Timeline", () => {
	it("lists each event with its date and detail, in the given order", () => {
		render(
			<Timeline
				emptyMessage="Nada"
				items={[
					{ id: "2", title: "Reposto", when: "24/10/2026", detail: "Pelo encarregado" },
					{ id: "1", title: "Arquivado", when: "01/10/2026" },
				]}
			/>,
		);

		const entries = screen.getAllByRole("listitem");
		expect(entries.map((e) => e.textContent)).toEqual([
			"Reposto24/10/2026Pelo encarregado",
			"Arquivado01/10/2026",
		]);
	});

	it("says so when there is nothing", () => {
		render(<Timeline emptyMessage="Sem histórico" items={[]} />);
		expect(screen.getByText("Sem histórico")).toBeInTheDocument();
	});
});
