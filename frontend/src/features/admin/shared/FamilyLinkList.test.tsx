import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FamilyLinkList } from "./FamilyLinkList";

afterEach(cleanup);

const links = [
	{ id: "a", name: "Ana", to: "/admin/atletas/a", tags: [], removable: true },
	{ id: "b", name: "Rui", to: "/admin/atletas/b", tags: ["EE"], removable: false },
];

describe("FamilyLinkList", () => {
	it("links each person, and only offers to remove what can be removed", async () => {
		const onRemove = vi.fn();
		render(
			<MemoryRouter>
				<FamilyLinkList links={links} emptyText="Ninguém" onRemove={onRemove} />
			</MemoryRouter>,
		);

		expect(screen.getByRole("link", { name: "Rui" })).toHaveAttribute("href", "/admin/atletas/b");
		expect(screen.getByText("EE")).toBeInTheDocument();
		expect(screen.getAllByRole("button")).toHaveLength(1);
		await userEvent.click(screen.getByRole("button", { name: "Remover Ana" }));
		expect(onRemove).toHaveBeenCalledWith(links[0]);
	});

	it("says when there is nobody", () => {
		render(<FamilyLinkList links={[]} emptyText="Ninguém" />);

		expect(screen.getByText("Ninguém")).toBeInTheDocument();
	});
});
