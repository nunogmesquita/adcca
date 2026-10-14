import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IdleWarningDialog } from "./IdleWarningDialog";

describe("IdleWarningDialog", () => {
	afterEach(cleanup);

	it("stays closed until the warning is due", () => {
		render(<IdleWarningDialog secondsLeft={null} onStay={vi.fn()} onSignOut={vi.fn()} />);
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});

	it("shows the countdown and lets the user stay or sign out", () => {
		const onStay = vi.fn();
		const onSignOut = vi.fn();
		render(<IdleWarningDialog secondsLeft={42} onStay={onStay} onSignOut={onSignOut} />);

		expect(screen.getByRole("dialog")).toHaveTextContent("termina dentro de 42 s");
		fireEvent.click(screen.getByRole("button", { name: "Continuar sessão" }));
		expect(onStay).toHaveBeenCalledOnce();
		fireEvent.click(screen.getByRole("button", { name: "Terminar sessão" }));
		expect(onSignOut).toHaveBeenCalledOnce();
	});

	it("keeps the session when dismissed with Escape", () => {
		const onStay = vi.fn();
		const onSignOut = vi.fn();
		render(<IdleWarningDialog secondsLeft={42} onStay={onStay} onSignOut={onSignOut} />);

		fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });

		expect(onStay).toHaveBeenCalledOnce();
		expect(onSignOut).not.toHaveBeenCalled();
	});
});
