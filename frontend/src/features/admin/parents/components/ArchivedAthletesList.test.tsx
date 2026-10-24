import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ParentAthlete } from "@/api/parents";
import { ArchivedAthletesList } from "./ArchivedAthletesList";

afterEach(cleanup);

const archived = { id: "a-1", name: "Rui" } as ParentAthlete;

describe("ArchivedAthletesList", () => {
	it("folds the archived athletes away and opens one on click", async () => {
		const onOpen = vi.fn();
		render(<ArchivedAthletesList athletes={[archived]} onOpen={onOpen} />);

		expect(screen.getByText("Atletas arquivados (1)")).toBeInTheDocument();
		await userEvent.click(screen.getByText("Atletas arquivados (1)"));
		await userEvent.click(screen.getByRole("button", { name: "Rui" }));

		expect(onOpen).toHaveBeenCalledWith("a-1");
	});

	it("renders nothing without archived athletes", () => {
		const { container } = render(<ArchivedAthletesList athletes={[]} onOpen={vi.fn()} />);
		expect(container).toBeEmptyDOMElement();
	});
});
