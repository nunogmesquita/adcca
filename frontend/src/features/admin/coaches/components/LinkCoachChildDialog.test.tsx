import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LinkCoachChildDialog } from "./LinkCoachChildDialog";

const api = vi.hoisted(() => ({ linkCoachChild: vi.fn() }));
vi.mock("@/api/coachFamily", () => api);

const athlete = { id: "a1", name: "Tiago", gender: "M" };
const coach = { id: "c1", name: "Rui Sá", kind: "COACH" as const };

beforeEach(() => {
	api.linkCoachChild.mockReset().mockResolvedValue(undefined);
});

afterEach(cleanup);

function show(props = {}) {
	const onLinked = vi.fn();
	render(
		<LinkCoachChildDialog
			coach={coach}
			athlete={athlete}
			onLinked={onLinked}
			onCancel={vi.fn()}
			{...props}
		/>,
	);
	return { onLinked };
}

describe("LinkCoachChildDialog", () => {
	it("links the coach and says the discount follows", async () => {
		const { onLinked } = show();

		expect(screen.getByText(/passa a aplicar-se/)).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Associar" }));

		expect(api.linkCoachChild).toHaveBeenCalledWith("c1", "a1");
		await waitFor(() => expect(onLinked).toHaveBeenCalled());
	});

	it("says nothing about a discount for staff", () => {
		show({ coach: { ...coach, kind: "STAFF" } });

		expect(screen.queryByText(/passa a aplicar-se/)).toBeNull();
	});

	it("shows why saving failed", async () => {
		api.linkCoachChild.mockRejectedValue(new Error("Este treinador está inativo"));
		show();

		await userEvent.click(screen.getByRole("button", { name: "Associar" }));

		expect(await screen.findByText("Este treinador está inativo")).toBeInTheDocument();
	});
});
