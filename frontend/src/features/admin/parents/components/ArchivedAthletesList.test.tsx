import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import type { ParentAthlete } from "@/api/parents";
import { ArchivedAthletesList } from "./ArchivedAthletesList";

afterEach(cleanup);

const archived = { id: "a-1", name: "Rui" } as ParentAthlete;

describe("ArchivedAthletesList", () => {
	it("folds the archived athletes away and links each to its page", async () => {
		render(<ArchivedAthletesList athletes={[archived]} hrefOf={(id) => `/admin/atletas/${id}`} />, {
			wrapper: MemoryRouter,
		});

		expect(screen.getByText("Atletas arquivados (1)")).toBeInTheDocument();
		await userEvent.click(screen.getByText("Atletas arquivados (1)"));

		expect(screen.getByRole("link", { name: "Rui" })).toHaveAttribute("href", "/admin/atletas/a-1");
	});

	it("renders nothing without archived athletes", () => {
		const { container } = render(<ArchivedAthletesList athletes={[]} hrefOf={(id) => id} />, {
			wrapper: MemoryRouter,
		});
		expect(container).toBeEmptyDOMElement();
	});
});
