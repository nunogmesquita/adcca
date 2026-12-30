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
	it("names the first cases of a group, each opening its page, and counts the rest", async () => {
		const items = Array.from({ length: 6 }, (_, i) => ({
			id: `r${i}`,
			name: `Atleta ${i}`,
			to: `/admin/colonias/c${i}`,
			detail: "Agosto",
		}));
		render(
			<MemoryRouter>
				<AttentionPanel
					groups={[{ key: "campRefunds", total: 9, items }]}
					notifications={notifications}
					onResolved={() => {}}
					status="ready"
					onRetry={() => {}}
				/>
			</MemoryRouter>,
		);

		await userEvent.click(screen.getByText("Devoluções de férias e colónias por fazer"));

		expect(screen.getByRole("link", { name: "Atleta 0" })).toHaveAttribute(
			"href",
			"/admin/colonias/c0",
		);
		expect(screen.queryByText("Atleta 5")).not.toBeInTheDocument();
		expect(screen.getByText("e mais 4")).toBeInTheDocument();
	});

	it("settles a bell notification from its row", async () => {
		const onResolved = vi.fn();
		render(
			<MemoryRouter>
				<AttentionPanel
					groups={[
						{
							key: "siblingClaims",
							total: 1,
							items: [],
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
