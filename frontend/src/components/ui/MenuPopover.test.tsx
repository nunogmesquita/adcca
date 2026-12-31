import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PHONE_QUERY } from "@/hooks/useMediaQuery";
import { MenuPopover } from "./MenuPopover";

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

function show(open: boolean) {
	const onClose = vi.fn();
	const view = render(
		<MenuPopover open={open} onClose={onClose} title="Exame médico-desportivo">
			<p>Estados</p>
		</MenuPopover>,
	);
	return { onClose, ...view };
}

describe("MenuPopover", () => {
	it("shows nothing until it is opened", () => {
		const { container } = show(false);

		expect(container).toBeEmptyDOMElement();
	});

	it("closes on Escape and on a click outside", async () => {
		const user = userEvent.setup();
		const { onClose, container } = show(true);
		expect(screen.getByText("Estados")).toBeInTheDocument();

		await user.keyboard("{Escape}");
		expect(onClose).toHaveBeenCalledTimes(1);

		await user.click(container.querySelector("button") as HTMLButtonElement);
		expect(onClose).toHaveBeenCalledTimes(2);
	});

	it("is a titled sheet on phones", () => {
		vi.stubGlobal("matchMedia", (query: string) => ({
			matches: query === PHONE_QUERY,
			addEventListener: () => {},
			removeEventListener: () => {},
		}));

		show(true);

		const sheet = screen.getByRole("dialog", { name: "Exame médico-desportivo" });
		expect(sheet).toContainElement(screen.getByText("Estados"));
	});
});
