import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PrintSheet } from "./PrintSheet";

afterEach(cleanup);

describe("PrintSheet", () => {
	it("mounts its content directly under the body, outside the app, in the print root", () => {
		render(
			<div id="app">
				<PrintSheet>
					<p>Só no papel</p>
				</PrintSheet>
			</div>,
		);
		const text = screen.getByText("Só no papel");
		expect(text.parentElement).toHaveClass("print-root");
		expect(text.parentElement?.parentElement).toBe(document.body);
		expect(document.getElementById("app")?.contains(text)).toBe(false);
	});
});
