import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Header } from "./Header";

vi.mock("@/hooks/useActiveSeason", () => ({
	useActiveSeason: () => ({ season: "2027/2028", endDate: null, loading: false }),
}));

afterEach(() => {
	cleanup();
});

function renderHeader(path = "/") {
	return render(
		<MemoryRouter initialEntries={[path]}>
			<Header />
		</MemoryRouter>,
	);
}

describe("Header", () => {
	it("leads with an enrolment button instead of the staff login", () => {
		renderHeader();

		const enrol = screen.getAllByRole("link", { name: /Inscrições/ })[0];
		expect(enrol).toHaveAttribute("href", "/inscricoes");
		expect(screen.queryByRole("link", { name: /área reservada/i })).toBeNull();
	});

	it("opens a dropdown with the keyboard and closes it with Escape", async () => {
		const user = userEvent.setup();
		renderHeader();

		const trigger = screen.getByRole("button", { name: /Outras atividades/ });
		expect(trigger).toHaveAttribute("aria-expanded", "false");

		trigger.focus();
		await user.keyboard("{Enter}");
		expect(trigger).toHaveAttribute("aria-expanded", "true");
		const menu = document.getElementById(trigger.getAttribute("aria-controls") ?? "");
		expect(menu).toBeVisible();
		expect(within(menu as HTMLElement).getByRole("link", { name: "Hoopi" })).toBeInTheDocument();

		await user.keyboard("{Escape}");
		expect(trigger).toHaveAttribute("aria-expanded", "false");
		expect(trigger).toHaveFocus();
	});

	it("keeps the closed mobile menu out of the tab order", () => {
		const { container } = renderHeader();

		const overlay = container.querySelector("[inert]");
		expect(overlay).not.toBeNull();
	});
});
