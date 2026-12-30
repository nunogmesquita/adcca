import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminPageLoad } from "./AdminPageLoad";

afterEach(cleanup);

describe("AdminPageLoad", () => {
	it("says the record is loading", () => {
		render(<AdminPageLoad load={{ status: "loading", reload: vi.fn() }} />);

		expect(screen.getByRole("status")).toBeInTheDocument();
		expect(screen.queryByRole("button")).toBeNull();
	});

	it("offers to try again when it can't be loaded", async () => {
		const reload = vi.fn();
		render(<AdminPageLoad load={{ status: "error", reload }} />);

		await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));

		expect(reload).toHaveBeenCalledOnce();
	});
});
