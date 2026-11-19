import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BoloRei, drawSlice, FAVA_ODDS } from "./BoloRei";

describe("drawSlice", () => {
	it("hides the fava in about one slice in five", () => {
		expect(drawSlice(() => 0)).toBe("fava");
		expect(drawSlice(() => FAVA_ODDS - 0.01)).toBe("fava");
		expect(drawSlice(() => FAVA_ODDS)).toBe("brinde");
		expect(drawSlice(() => 0.99)).toBe("brinde");
	});
});

describe("BoloRei", () => {
	afterEach(cleanup);

	it("gives one slice per visit, then says it was already eaten", () => {
		render(<BoloRei random={() => 0.5} />);
		const cake = screen.getByRole("button", { name: "Uma fatia de bolo-rei" });
		expect(screen.getByRole("status")).toBeEmptyDOMElement();

		fireEvent.click(cake);
		expect(screen.getByRole("status")).toHaveTextContent("Saiu-lhe o brinde");

		fireEvent.click(cake);
		expect(screen.getByRole("status")).toHaveTextContent("Já comeu a sua fatia.");
	});

	it("can hand out the fava", () => {
		render(<BoloRei random={() => 0.1} />);
		fireEvent.click(screen.getByRole("button", { name: "Uma fatia de bolo-rei" }));
		expect(screen.getByRole("status")).toHaveTextContent("Saiu-lhe a fava");
	});
});
