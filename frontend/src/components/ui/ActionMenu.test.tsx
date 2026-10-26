import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PHONE_QUERY } from "@/hooks/useMediaQuery";
import { ActionMenu } from "./ActionMenu";

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

function stubPhone() {
	vi.stubGlobal("matchMedia", (query: string) => ({
		matches: query === PHONE_QUERY,
		addEventListener: () => {},
		removeEventListener: () => {},
	}));
}

describe("ActionMenu", () => {
	it("opens a popover and runs the chosen action", async () => {
		// Given
		const user = userEvent.setup();
		const onPrint = vi.fn();
		render(
			<ActionMenu
				label="Mais ações"
				actions={[{ key: "print", label: "Imprimir", icon: "print", onSelect: onPrint }]}
			/>,
		);
		const trigger = screen.getByRole("button", { name: "Mais ações" });
		expect(screen.queryByRole("button", { name: "Imprimir" })).toBeNull();

		// When
		await user.click(trigger);
		await user.click(screen.getByRole("button", { name: "Imprimir" }));

		// Then
		expect(onPrint).toHaveBeenCalledOnce();
		expect(trigger).toHaveAttribute("aria-expanded", "false");
	});

	it("opens a titled sheet on phones", async () => {
		// Given
		stubPhone();
		const user = userEvent.setup();
		render(
			<ActionMenu
				label="Mais ações"
				actions={[{ key: "export", label: "Exportar", onSelect: vi.fn() }]}
			/>,
		);

		// When
		await user.click(screen.getByRole("button", { name: "Mais ações" }));

		// Then
		const sheet = screen.getByRole("dialog", { name: "Mais ações" });
		expect(sheet).toContainElement(screen.getByRole("button", { name: "Exportar" }));
	});

	it("renders nothing without actions", () => {
		// When
		const { container } = render(<ActionMenu label="Mais ações" actions={[]} />);

		// Then
		expect(container).toBeEmptyDOMElement();
	});
});
