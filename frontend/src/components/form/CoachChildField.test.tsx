import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CoachChildField } from "./CoachChildField";

vi.mock("@/api/coaches", () => ({ fetchCoaches: vi.fn().mockResolvedValue([]) }));

afterEach(cleanup);

describe("CoachChildField", () => {
	it("shows its label where nothing above names the field", () => {
		render(<CoachChildField coach={null} gender="" onChange={vi.fn()} />);
		expect(screen.getByText("Filho/a de treinador/a")).not.toHaveClass("sr-only");
	});

	it("keeps the label for screen readers only under a section with the same title", () => {
		render(<CoachChildField coach={null} gender="" onChange={vi.fn()} hideLabel />);
		expect(screen.getByText("Filho/a de treinador/a")).toHaveClass("sr-only");
	});
});
