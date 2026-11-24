import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { updatePortalConsents } from "@/api/parentPortal";
import { PendingConsentsCard } from "./PendingConsentsCard";

vi.mock("@/api/parentPortal", () => ({ updatePortalConsents: vi.fn() }));

const child = {
	id: "a-1",
	name: "Rita",
	photoUrl: null,
	birthDate: "2016-01-01",
	archived: false,
	activities: [],
	renewable: false,
	consentsPending: true,
};

describe("PendingConsentsCard", () => {
	afterEach(cleanup);

	it("only saves once both required declarations are ticked", async () => {
		const user = userEvent.setup();
		const onAnswered = vi.fn();
		vi.mocked(updatePortalConsents).mockResolvedValue(undefined);
		render(<PendingConsentsCard child={child} onAnswered={onAnswered} />);

		const save = screen.getByRole("button", { name: "Aceitar declarações" });
		expect(save).toBeDisabled();
		const [cancel, data] = screen.getAllByRole("checkbox");
		await user.click(cancel);
		expect(save).toBeDisabled();
		await user.click(data);
		await user.click(save);

		await waitFor(() =>
			expect(updatePortalConsents).toHaveBeenCalledWith("a-1", {
				cancel: true,
				data: true,
				image: false,
			}),
		);
		expect(onAnswered).toHaveBeenCalled();
	});
});
