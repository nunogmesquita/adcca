import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PresenceToggle } from "./PresenceToggle";

afterEach(cleanup);

describe("PresenceToggle", () => {
	it("says which half is on, and tells which one was tapped", async () => {
		const onPresent = vi.fn();
		const onMissed = vi.fn();
		render(<PresenceToggle name="Eva" present onPresent={onPresent} onMissed={onMissed} />);
		const yes = screen.getByRole("button", { name: "Eva: Presente" });
		const no = screen.getByRole("button", { name: "Eva: Faltou" });
		expect(yes).toHaveAttribute("aria-pressed", "true");
		expect(no).toHaveAttribute("aria-pressed", "false");
		await userEvent.click(no);
		expect(onMissed).toHaveBeenCalledOnce();
		await userEvent.click(yes);
		expect(onPresent).toHaveBeenCalledOnce();
	});
});
