import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChoiceButton } from "./ChoiceButton";

afterEach(cleanup);

describe("ChoiceButton", () => {
	it("shows the answer and what it means, and calls back on tap", async () => {
		const onClick = vi.fn();
		render(<ChoiceButton title="Este aparelho" description="312 linhas" onClick={onClick} />);
		await userEvent.click(screen.getByRole("button", { name: /Este aparelho/ }));
		expect(onClick).toHaveBeenCalledOnce();
		expect(screen.getByRole("button")).toHaveTextContent("312 linhas");
	});

	it("does nothing while disabled", async () => {
		const onClick = vi.fn();
		render(<ChoiceButton title="A" description="B" onClick={onClick} disabled />);
		await userEvent.click(screen.getByRole("button"));
		expect(onClick).not.toHaveBeenCalled();
	});
});
