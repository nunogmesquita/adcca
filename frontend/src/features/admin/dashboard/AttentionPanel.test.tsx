import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import type { AdminNotifications } from "@/api/adminNotifications";
import { AttentionPanel } from "./AttentionPanel";

const rejectDiscountClaim = vi.fn().mockResolvedValue(undefined);
vi.mock("@/api/adminNotifications", async (orig) => ({
	...(await orig<typeof import("@/api/adminNotifications")>()),
	rejectDiscountClaim: (...args: unknown[]) => rejectDiscountClaim(...args),
}));

const notifications = {
	siblingClaims: {
		total: 1,
		items: [{ athleteId: "a1", athleteName: "Maria", parentName: "João" }],
	},
} as unknown as AdminNotifications;

describe("AttentionPanel", () => {
	it("settles a bell notification from its row", async () => {
		const onResolved = vi.fn();
		render(
			<MemoryRouter>
				<AttentionPanel
					groups={[
						{
							key: "siblingClaims",
							total: 1,
							items: [{ id: "a1", label: "Maria" }],
							resolvable: "siblingClaims",
						},
					]}
					notifications={notifications}
					onResolved={onResolved}
					status="ready"
					onRetry={() => {}}
				/>
			</MemoryRouter>,
		);

		await userEvent.click(screen.getByText(/Irmãos declarados/));
		await userEvent.click(await screen.findByRole("button", { name: /não tem irmão/i }));

		expect(rejectDiscountClaim).toHaveBeenCalledWith("a1", "SIBLING");
		expect(onResolved).toHaveBeenCalled();
	});
});
