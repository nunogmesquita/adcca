import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Disclosure } from "./Disclosure";

afterEach(cleanup);

describe("Disclosure", () => {
	it("keeps the panel closed until the row is pressed", () => {
		render(<Disclosure summary="2024/2025">Plantel</Disclosure>);
		const row = screen.getByRole("button", { name: "2024/2025" });

		expect(row).toHaveAttribute("aria-expanded", "false");
		expect(screen.queryByText("Plantel")).not.toBeVisible();

		fireEvent.click(row);

		expect(row).toHaveAttribute("aria-expanded", "true");
		expect(screen.getByText("Plantel")).toBeVisible();
	});

	it("keeps the aside's own controls apart from the row", () => {
		let pressed = 0;
		render(
			<Disclosure
				summary="Linha"
				aside={
					<button type="button" onClick={() => pressed++}>
						Foto
					</button>
				}
			>
				Conteúdo
			</Disclosure>,
		);

		fireEvent.click(screen.getByRole("button", { name: "Foto" }));

		expect(pressed).toBe(1);
		expect(screen.getByRole("button", { name: "Linha" })).toHaveAttribute("aria-expanded", "false");
	});

	it("closes again on a second press", () => {
		render(<Disclosure summary="Linha">Conteúdo</Disclosure>);
		const row = screen.getByRole("button", { name: "Linha" });

		fireEvent.click(row);
		fireEvent.click(row);

		expect(row).toHaveAttribute("aria-expanded", "false");
	});
});
