import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { InfoTip } from "./InfoTip";

function mockPhone(isPhone: boolean) {
	vi.stubGlobal("matchMedia", (query: string) => ({
		matches: isPhone && query.includes("max-width"),
		addEventListener: () => {},
		removeEventListener: () => {},
	}));
}

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

function tip() {
	return (
		<InfoTip title="Descontos cumulativos" example={<b>Exemplo com 10% e 5%.</b>}>
			Escolhe se os descontos somam.
		</InfoTip>
	);
}

describe("InfoTip", () => {
	it("starts closed, with a button named after its subject", () => {
		render(tip());

		const button = screen.getByRole("button", { name: "Mais informação: Descontos cumulativos" });
		expect(button).toHaveAttribute("aria-expanded", "false");
		expect(screen.queryByRole("dialog")).toBeNull();
	});

	it("opens a panel with the text and the example on click", async () => {
		const user = userEvent.setup();
		render(tip());

		await user.click(screen.getByRole("button"));

		const panel = screen.getByRole("dialog", { name: "Descontos cumulativos" });
		expect(panel).toHaveTextContent("Escolhe se os descontos somam.");
		expect(panel).toHaveTextContent("Exemplo com 10% e 5%.");
		expect(screen.getByRole("button")).toHaveAttribute("aria-expanded", "true");
	});

	it("closes with Escape", async () => {
		const user = userEvent.setup();
		render(tip());
		await user.click(screen.getByRole("button"));

		await user.keyboard("{Escape}");

		expect(screen.queryByRole("dialog")).toBeNull();
	});

	it("closes on a press outside, but not inside the panel", async () => {
		const user = userEvent.setup();
		render(
			<div>
				<p>Fora</p>
				{tip()}
			</div>,
		);
		await user.click(screen.getByRole("button"));

		await user.click(screen.getByRole("dialog"));
		expect(screen.getByRole("dialog")).toBeInTheDocument();

		await user.click(screen.getByText("Fora"));
		expect(screen.queryByRole("dialog")).toBeNull();
	});

	it("toggles shut when the button is pressed again", async () => {
		const user = userEvent.setup();
		render(tip());
		const button = screen.getByRole("button");

		await user.click(button);
		await user.click(button);

		expect(screen.queryByRole("dialog")).toBeNull();
	});

	it("opens as a sheet with a Fechar button on phones", async () => {
		mockPhone(true);
		const user = userEvent.setup();
		render(tip());

		await user.click(screen.getByRole("button", { name: /Mais informação/ }));

		const sheet = screen.getByRole("dialog");
		expect(sheet).toHaveTextContent("Escolhe se os descontos somam.");
		await user.click(screen.getByRole("button", { name: "Fechar" }));
		expect(screen.queryByRole("dialog")).toBeNull();
	});
});
