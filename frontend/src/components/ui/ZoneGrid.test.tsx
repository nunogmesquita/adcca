import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ZoneGrid } from "./ZoneGrid";

afterEach(cleanup);

describe("ZoneGrid", () => {
	it("gives back the zone tapped", async () => {
		const onPick = vi.fn();
		render(<ZoneGrid label="Campo" selected={[3]} onPick={onPick} />);
		expect(screen.getAllByRole("button")).toHaveLength(12);
		expect(screen.getByRole("button", { name: "Zona 3" }).getAttribute("aria-pressed")).toBe(
			"true",
		);
		await userEvent.click(screen.getByRole("button", { name: "Zona 7" }));
		expect(onPick).toHaveBeenCalledWith(7);
	});

	it("reads as a map of counts, with nothing to tap", () => {
		render(<ZoneGrid label="Mapa" counts={[4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2]} />);
		expect(screen.queryByRole("button")).toBeNull();
		expect(screen.getByTitle("Zona 1: 4")).toBeTruthy();
	});
});
