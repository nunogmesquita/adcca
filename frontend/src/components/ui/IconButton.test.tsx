import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IconButton } from "./IconButton";

afterEach(cleanup);

describe("IconButton", () => {
	it("is named by its label, for screen readers and the tooltip", async () => {
		const onClick = vi.fn();
		render(<IconButton icon="close" label="Remover Ana" onClick={onClick} />);
		const button = screen.getByRole("button", { name: "Remover Ana" });
		expect(button).toHaveAttribute("title", "Remover Ana");
		await userEvent.click(button);
		expect(onClick).toHaveBeenCalledOnce();
	});

	it("grows to a 44 px touch target on touch screens", () => {
		render(<IconButton icon="close" label="Remover" />);
		expect(screen.getByRole("button")).toHaveClass("pointer-coarse:h-11", "pointer-coarse:w-11");
	});
});
