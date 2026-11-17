import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ParentAgendaPage } from "./ParentAgendaPage";

vi.mock("@/api/parentPortal", async (original) => ({
	...(await original<typeof import("@/api/parentPortal")>()),
	fetchPortalCalendar: vi.fn().mockResolvedValue({ days: [], events: [] }),
}));
vi.mock("../layout/ParentPortalContext", () => ({
	useParentPortal: () => ({ me: { children: [] } }),
}));
vi.mock("../components/AgendaDays", () => ({ AgendaDays: () => null }));

afterEach(cleanup);

describe("ParentAgendaPage", () => {
	it("offers the current week once another one is shown", async () => {
		const user = userEvent.setup();
		render(
			<MemoryRouter>
				<ParentAgendaPage />
			</MemoryRouter>,
		);
		const label = screen.getByText(/ a /, { selector: "[aria-live]" });
		const current = label.textContent;
		expect(screen.queryByRole("button", { name: "Esta semana" })).toBeNull();

		await user.click(screen.getByRole("button", { name: "Semana seguinte" }));
		expect(label.textContent).not.toBe(current);
		await user.click(screen.getByRole("button", { name: "Esta semana" }));

		expect(label.textContent).toBe(current);
		expect(screen.queryByRole("button", { name: "Esta semana" })).toBeNull();
	});
});
