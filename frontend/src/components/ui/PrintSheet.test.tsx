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

	it("prints in landscape unless asked for portrait", () => {
		const { unmount } = render(
			<PrintSheet>
				<p>Deitado</p>
			</PrintSheet>,
		);
		expect(document.body.innerHTML).not.toContain("A4 portrait");
		unmount();

		render(
			<PrintSheet orientation="portrait">
				<p>Em pé</p>
			</PrintSheet>,
		);
		expect(document.body.innerHTML).toContain("@page { size: A4 portrait; }");
	});
});
