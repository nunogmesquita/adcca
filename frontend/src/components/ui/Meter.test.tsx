import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Meter } from "./Meter";

afterEach(() => cleanup());

describe("Meter", () => {
	it("reports the share filled as a percentage", () => {
		// When
		render(<Meter value={0.35} label="Lugares ocupados" />);

		// Then
		const meter = screen.getByRole("meter", { name: "Lugares ocupados" });
		expect(meter).toHaveValue(35);
	});

	it("never fills past the whole", () => {
		// When
		render(<Meter value={1.2} label="Lugares ocupados" />);

		// Then
		expect(screen.getByRole("meter")).toHaveValue(100);
	});
});
