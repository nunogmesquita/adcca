import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Header } from "./Header";

vi.mock("@/hooks/useActiveSeason", () => ({
	useActiveSeason: () => ({ season: "2027/2028", endDate: null, loading: false }),
}));

const shop = vi.hoisted(() => ({ open: false }));
vi.mock("@/features/shop/useShopOpen", () => ({ useShopOpen: () => shop.open }));

afterEach(() => {
	cleanup();
	shop.open = false;
});

function renderHeader(path = "/") {
	return render(
		<MemoryRouter initialEntries={[path]}>
			<Header />
		</MemoryRouter>,
	);
}

describe("Header", () => {
	it("has the Loja only while something is on sale there", () => {
		renderHeader();
		expect(screen.queryByRole("link", { name: "Loja" })).not.toBeInTheDocument();
		cleanup();

		shop.open = true;
		renderHeader("/loja/carrinho");
		expect(screen.getAllByRole("link", { name: "Loja" })[0]).toHaveAttribute("href", "/loja");
	});

	it("offers staff access in the top-right corner and enrolments in the menu", () => {
		renderHeader();

		expect(screen.getByRole("link", { name: /Acesso reservado/ })).toHaveAttribute(
			"href",
			"/login",
		);
		expect(screen.getAllByRole("link", { name: /Época 2027\/2028/ })[0]).toHaveAttribute(
			"href",
			"/inscricoes",
		);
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

	it("groups the sports and their achievements under Modalidades", () => {
		renderHeader("/modalidades/palmares");

		const trigger = screen.getByRole("button", { name: /Modalidades/ });
		const menu = document.getElementById(trigger.getAttribute("aria-controls") ?? "");

		expect(trigger).toHaveClass("text-primary");
		expect(
			within(menu as HTMLElement).getByRole("link", { name: "Todas as modalidades", hidden: true }),
		).not.toHaveClass("text-primary");
		expect(
			within(menu as HTMLElement).getByRole("link", { name: "Palmarés", hidden: true }),
		).toHaveClass("text-primary");
	});

	it("keeps the closed mobile menu out of the tab order", () => {
		const { container } = renderHeader();

		const overlay = container.querySelector("[inert]");
		expect(overlay).not.toBeNull();
	});
});
