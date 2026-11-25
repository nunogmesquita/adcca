import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ParentCoachLinks } from "./ParentCoachLinks";

vi.mock("@/api/coachFamily", () => ({
	fetchGuardianCoaches: vi.fn(async () => [
		{
			parentId: "p1",
			coaches: [
				{
					coachId: "c1",
					name: "Rui Sá",
					active: false,
					linked: false,
					guardian: true,
					photoUrl: "https://cdn.example/rui.jpg",
				},
			],
		},
	]),
}));

afterEach(cleanup);

function show(parentId: string) {
	return render(
		<MemoryRouter>
			<ParentCoachLinks parentId={parentId} />
		</MemoryRouter>,
	);
}

describe("ParentCoachLinks", () => {
	it("links a guardian to the coach they also are", async () => {
		show("p1");

		expect(await screen.findByRole("link", { name: "Rui Sá" })).toHaveAttribute(
			"href",
			"/admin/equipa-tecnica/c1",
		);
		expect(screen.getByText("Inativo/a")).toBeInTheDocument();
		expect(document.querySelector('img[src="https://cdn.example/rui.jpg"]')).not.toBeNull();
	});

	it("shows nothing for other guardians", async () => {
		const { container } = show("p2");

		await Promise.resolve();
		expect(container).toBeEmptyDOMElement();
	});
});
