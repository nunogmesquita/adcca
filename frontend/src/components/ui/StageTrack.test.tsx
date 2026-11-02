import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { StageTrack } from "./StageTrack";

afterEach(cleanup);

const stages = ["Parado", "Fora do campo", "Controlo", "Disponível"];

describe("StageTrack", () => {
	it("marks the current stage for screen readers too", () => {
		render(<StageTrack stages={stages} current={2} label="Regresso" />);
		const list = screen.getByRole("list", { name: "Regresso" });
		const items = within(list).getAllByRole("listitem");
		expect(items).toHaveLength(4);
		expect(items[2]).toHaveAttribute("aria-current", "step");
		expect(items[1]).not.toHaveAttribute("aria-current");
	});

	it("shows a lock on the stages that are shut", () => {
		render(<StageTrack stages={stages} current={0} lockedFrom={2} label="Regresso" />);
		expect(screen.getAllByText("lock")).toHaveLength(2);
	});
});
