import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Tooltip } from "./Tooltip";

afterEach(cleanup);

describe("Tooltip", () => {
	it("shows its text on hover and hides it on leave", () => {
		render(
			<Tooltip text="Futsal · Petizes">
				<span>Futsal</span>
			</Tooltip>,
		);
		expect(screen.queryByRole("tooltip")).toBeNull();

		fireEvent.mouseEnter(screen.getByText("Futsal"));
		expect(screen.getByRole("tooltip")).toHaveTextContent("Futsal · Petizes");

		fireEvent.mouseLeave(screen.getByText("Futsal"));
		expect(screen.queryByRole("tooltip")).toBeNull();
	});

	it("is drawn on the page, outside the element, so nothing around it clips it", () => {
		const { container } = render(
			<Tooltip text="Dica">
				<span>Alvo</span>
			</Tooltip>,
		);
		fireEvent.mouseEnter(screen.getByText("Alvo"));
		expect(container.querySelector("[role=tooltip]")).toBeNull();
		expect(document.body.querySelector("[role=tooltip]")).not.toBeNull();
	});
});
