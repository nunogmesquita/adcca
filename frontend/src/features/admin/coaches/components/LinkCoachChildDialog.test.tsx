import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LinkCoachChildDialog } from "./LinkCoachChildDialog";

const api = vi.hoisted(() => ({ fetchAthleteCoachFamily: vi.fn(), linkCoachChild: vi.fn() }));
vi.mock("@/api/coachFamily", () => api);

const athlete = { id: "a1", name: "Tiago" };
const coach = { id: "c1", name: "Rui Sá", kind: "COACH" as const };
const TICK = "Aplicar também o desconto de filho/a de treinador/a";

beforeEach(() => {
	api.fetchAthleteCoachFamily
		.mockReset()
		.mockResolvedValue({ coaches: [], discountApplies: false });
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
	it("links without the discount unless it is ticked", async () => {
		const { onLinked } = show();

		await screen.findByLabelText(TICK);
		await userEvent.click(screen.getByRole("button", { name: "Associar" }));

		expect(api.linkCoachChild).toHaveBeenCalledWith("c1", "a1", false);
		await waitFor(() => expect(onLinked).toHaveBeenCalled());
	});

	it("applies the discount when ticked", async () => {
		show();

		await userEvent.click(await screen.findByLabelText(TICK));
		await userEvent.click(screen.getByRole("button", { name: "Associar" }));

		expect(api.linkCoachChild).toHaveBeenCalledWith("c1", "a1", true);
	});

	it("starts with the discount ticked when asked to", async () => {
		show({ discountChecked: true });

		expect(await screen.findByLabelText(TICK)).toBeChecked();
		await userEvent.click(screen.getByRole("button", { name: "Associar" }));

		expect(api.linkCoachChild).toHaveBeenCalledWith("c1", "a1", true);
	});

	it("does not offer the discount to a guardian who already has it", async () => {
		api.fetchAthleteCoachFamily.mockResolvedValue({ coaches: [], discountApplies: true });
		show();

		await waitFor(() => expect(api.fetchAthleteCoachFamily).toHaveBeenCalled());
		expect(screen.queryByLabelText(TICK)).toBeNull();
	});

	it("does not offer the discount for staff", async () => {
		show({ coach: { ...coach, kind: "STAFF" } });

		await waitFor(() => expect(api.fetchAthleteCoachFamily).toHaveBeenCalled());
		expect(screen.queryByLabelText(TICK)).toBeNull();
	});

	it("shows why saving failed", async () => {
		api.linkCoachChild.mockRejectedValue(new Error("Este treinador está inativo"));
		show();

		await userEvent.click(screen.getByRole("button", { name: "Associar" }));

		expect(await screen.findByText("Este treinador está inativo")).toBeInTheDocument();
	});
});
