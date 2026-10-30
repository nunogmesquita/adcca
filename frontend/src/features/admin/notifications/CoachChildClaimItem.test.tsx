import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CoachChildClaim } from "@/api/adminNotifications";
import { CoachChildClaimItem } from "./CoachChildClaimItem";

vi.mock("@/api/coaches", () => ({
	fetchCoaches: vi.fn(async () => [
		{ id: "c1", name: "Ana Sá", fullName: "Ana Sá", email: null, active: true },
	]),
}));

afterEach(cleanup);

const claim: CoachChildClaim = {
	id: "claim-1",
	parentId: "parent-1",
	parentName: "Rui Silva",
	parentEmail: "rui@test.com",
	parentNif: null,
	createdAt: "2026-10-22T10:00:00Z",
};

function renderItem(props: Partial<React.ComponentProps<typeof CoachChildClaimItem>> = {}) {
	return render(
		<MemoryRouter>
			<ul>
				<CoachChildClaimItem
					claim={claim}
					onNavigate={vi.fn()}
					onApprove={vi.fn()}
					onDismiss={vi.fn()}
					{...props}
				/>
			</ul>
		</MemoryRouter>,
	);
}

describe("CoachChildClaimItem", () => {
	it("links to the parent", () => {
		renderItem();

		expect(screen.getByRole("link", { name: "Rui Silva" }).getAttribute("href")).toBe(
			"/admin/encarregados-educacao/parent-1",
		);
	});

	it("approves and refuses with one click each", async () => {
		const onApprove = vi.fn();
		const onDismiss = vi.fn();
		renderItem({ onApprove, onDismiss });

		await userEvent.click(screen.getByRole("button", { name: "Aprovar desconto" }));
		await userEvent.click(screen.getByRole("button", { name: "Recusar" }));

		expect(onApprove).toHaveBeenCalledWith(undefined);
		expect(onDismiss).toHaveBeenCalledTimes(1);
	});

	it("can name the coach when approving", async () => {
		const onApprove = vi.fn();
		renderItem({ onApprove });

		await userEvent.type(screen.getByRole("combobox"), "ana");
		await userEvent.click(await screen.findByText("Ana Sá"));
		await userEvent.click(screen.getByRole("button", { name: "Aprovar desconto" }));

		expect(onApprove).toHaveBeenCalledWith("c1");
	});
});
