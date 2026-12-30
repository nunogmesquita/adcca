import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PHONE_QUERY } from "@/hooks/useMediaQuery";
import { StatusMenuButton, type StatusOption } from "./StatusMenuButton";

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

const OPTIONS: StatusOption<"TODO" | "DONE">[] = [
	{ value: "TODO", label: "Por fazer", tone: "danger" },
	{ value: "DONE", label: "Feito", tone: "success" },
];

function show(stacked = false) {
	const onPick = vi.fn();
	render(
		<StatusMenuButton
			label="EMD"
			title="Exame médico-desportivo"
			options={OPTIONS}
			value="TODO"
			onPick={onPick}
			stacked={stacked}
		/>,
	);
	return { onPick, button: screen.getByRole("button", { name: /^EMD/ }) };
}

describe("StatusMenuButton", () => {
	it("shows the state, and saves another one as soon as it is picked", async () => {
		const user = userEvent.setup();
		const { onPick, button } = show();
		expect(button).toHaveTextContent("Por fazer");
		expect(screen.queryByText("Exame médico-desportivo")).toBeNull();

		await user.click(button);
		expect(screen.getByText("Exame médico-desportivo")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "Por fazer" })).toHaveAttribute(
			"aria-pressed",
			"true",
		);
		await user.click(screen.getByRole("button", { name: "Feito" }));

		expect(onPick).toHaveBeenCalledExactlyOnceWith("DONE");
		expect(button).toHaveAttribute("aria-expanded", "false");
		expect(button).toHaveFocus();
	});

	it("only closes when the current state is picked again", async () => {
		const user = userEvent.setup();
		const { onPick, button } = show();

		await user.click(button);
		await user.click(screen.getByRole("button", { name: "Por fazer" }));

		expect(onPick).not.toHaveBeenCalled();
		expect(button).toHaveAttribute("aria-expanded", "false");
	});

	it("opens a titled sheet on phones", async () => {
		vi.stubGlobal("matchMedia", (query: string) => ({
			matches: query === PHONE_QUERY,
			addEventListener: () => {},
			removeEventListener: () => {},
		}));
		const user = userEvent.setup();
		const { onPick, button } = show(true);

		await user.click(button);
		const sheet = screen.getByRole("dialog", { name: "Exame médico-desportivo" });
		await user.click(within(sheet).getByRole("button", { name: "Feito" }));

		expect(onPick).toHaveBeenCalledExactlyOnceWith("DONE");
	});
});
