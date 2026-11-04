import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ParentChangeItem } from "./ParentChangeItem";

afterEach(cleanup);

describe("ParentChangeItem", () => {
	it("names the fields, flags an age-group problem and is marked seen", () => {
		const onSeen = vi.fn();
		render(
			<MemoryRouter>
				<ul>
					<ParentChangeItem
						change={{
							id: "c",
							parentId: "p",
							parentName: "Ana Ferreira",
							athleteId: "a",
							athleteName: "Tomás",
							kind: "EDIT",
							fields: ["birthDate", "phone"],
							outOfAgeGroup: true,
							createdAt: "2026-11-02T10:00:00Z",
						}}
						onNavigate={vi.fn()}
						onSeen={onSeen}
					/>
				</ul>
			</MemoryRouter>,
		);

		expect(screen.getByRole("link", { name: "Tomás" })).toHaveAttribute("href", "/admin/atletas/a");
		expect(
			screen.getByText("Ana Ferreira (Tomás) alterou: Data de nascimento, Telemóvel"),
		).toBeInTheDocument();
		expect(screen.getByText("A nova data de nascimento fica fora do escalão")).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "Visto" }));
		expect(onSeen).toHaveBeenCalled();
	});
});
