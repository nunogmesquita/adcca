import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { ZoomableImage } from "./ZoomableImage";

afterEach(cleanup);

describe("ZoomableImage", () => {
	it("opens the image full screen on a click", async () => {
		render(<ZoomableImage src="https://img/campo.png" alt="Finalização" />);
		expect(screen.queryByRole("dialog")).toBeNull();
		await userEvent.click(screen.getByRole("button", { name: "Ver Finalização" }));
		expect(await screen.findByRole("dialog")).toBeInTheDocument();
	});
});
