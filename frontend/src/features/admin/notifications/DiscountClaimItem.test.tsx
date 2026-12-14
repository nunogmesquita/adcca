import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { confirmEducatorChildClaim, rejectDiscountClaim } from "@/api/adminNotifications";
import { DiscountClaimItem } from "./DiscountClaimItem";

vi.mock("@/api/adminNotifications", () => ({
	rejectDiscountClaim: vi.fn(async () => undefined),
	confirmEducatorChildClaim: vi.fn(async () => undefined),
}));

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

function renderItem(kind: "SIBLING" | "COACH_CHILD" | "EDUCATOR_CHILD", onSettled = vi.fn()) {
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
	it("confirms an educator-child answer, which already counts", async () => {
		const onSettled = renderItem("EDUCATOR_CHILD");

		expect(
			screen.getByText(/Ana Silva indicou ser filho\(a\) de educador\(a\)/),
		).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));

		await waitFor(() => expect(onSettled).toHaveBeenCalled());
		expect(confirmEducatorChildClaim).toHaveBeenCalledWith("a-1");
		expect(rejectDiscountClaim).not.toHaveBeenCalled();
	});

	it("takes an educator-child discount away", async () => {
		const onSettled = renderItem("EDUCATOR_CHILD");

		await userEvent.click(screen.getByRole("button", { name: "Não é filho(a) de educador(a)" }));

		await waitFor(() => expect(onSettled).toHaveBeenCalled());
		expect(rejectDiscountClaim).toHaveBeenCalledWith("a-1", "EDUCATOR_CHILD");
	});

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
