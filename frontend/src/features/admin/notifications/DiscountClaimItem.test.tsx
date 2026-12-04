import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { rejectDiscountClaim } from "@/api/adminNotifications";
import { DiscountClaimItem } from "./DiscountClaimItem";

vi.mock("@/api/adminNotifications", () => ({ rejectDiscountClaim: vi.fn(async () => undefined) }));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const claim = {
	athleteId: "a-1",
	athleteName: "Tiago Silva",
	athleteGender: "M",
	parentId: "p-1",
	parentName: "Ana Silva",
};

function renderItem(kind: "SIBLING" | "COACH_CHILD", onSettled = vi.fn()) {
	render(
		<MemoryRouter>
			<ul>
				<DiscountClaimItem kind={kind} claim={claim} onNavigate={vi.fn()} onSettled={onSettled} />
			</ul>
		</MemoryRouter>,
	);
	return onSettled;
}

describe("DiscountClaimItem", () => {
	it("sends a sibling claim to the athlete's page to link the sibling", () => {
		renderItem("SIBLING");

		expect(screen.getByText(/Ana Silva indicou que tem irmãos/)).toBeInTheDocument();
		expect(screen.getByRole("link", { name: "Ligar irmão" })).toHaveAttribute(
			"href",
			"/admin/atletas/a-1",
		);
	});

	it("rejects a sibling claim", async () => {
		const onSettled = renderItem("SIBLING");

		await userEvent.click(screen.getByRole("button", { name: "Não tem irmãos" }));

		await waitFor(() => expect(onSettled).toHaveBeenCalled());
		expect(rejectDiscountClaim).toHaveBeenCalledWith("a-1", "SIBLING");
	});

	it("opens a coach picker for a coach-child claim", async () => {
		renderItem("COACH_CHILD");

		await userEvent.click(screen.getByRole("button", { name: "Ligar treinador" }));

		expect(await screen.findByRole("dialog")).toHaveTextContent(
			"Escolha o treinador de quem Tiago Silva é filho.",
		);
	});

	it("rejects a coach-child claim", async () => {
		renderItem("COACH_CHILD");

		await userEvent.click(screen.getByRole("button", { name: "Não é filho de treinador" }));

		await waitFor(() => expect(rejectDiscountClaim).toHaveBeenCalledWith("a-1", "COACH_CHILD"));
	});
});
