import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/http";
import { ErrorToast, SuccessToast } from "@/components/ui";
import { EMD } from "@/features/coach/physical/paperwork";
import { PaperworkMenu } from "./PaperworkMenu";

const api = vi.hoisted(() => ({ fetchEmd: vi.fn(), saveEmd: vi.fn() }));
vi.mock("@/api/coachPhysical", async (original) => ({
	...(await original<typeof import("@/api/coachPhysical")>()),
	...api,
}));

const todo = { applies: true, status: "TODO", season: "2026/2027" };

beforeEach(() => {
	api.fetchEmd.mockReset().mockResolvedValue(todo);
	api.saveEmd.mockReset();
});
afterEach(cleanup);

const show = () =>
	render(
		<>
			<PaperworkMenu paperwork={EMD} athleteId="a1" stacked={false} />
			<SuccessToast />
			<ErrorToast />
		</>,
	);

async function pickDone() {
	await userEvent.click(await screen.findByRole("button", { name: "EMD Por fazer" }));
	await userEvent.click(screen.getByRole("button", { name: "Feito" }));
}

describe("PaperworkMenu", () => {
	it("saves the picked state, and says so", async () => {
		api.saveEmd.mockResolvedValue({ ...todo, status: "DONE" });
		show();

		await pickDone();

		expect(api.saveEmd).toHaveBeenCalledWith("a1", { status: "DONE" });
		expect(screen.getByRole("button", { name: "EMD Feito" })).toBeInTheDocument();
		expect(await screen.findByText("EMD guardado.")).toBeInTheDocument();
	});

	it("goes back to what it was, and says why, when it can't be saved", async () => {
		api.saveEmd.mockRejectedValue(new ApiError("Não há época ativa", 409));
		show();

		await pickDone();

		expect(await screen.findByText("Não há época ativa")).toBeInTheDocument();
		expect(screen.getByRole("button", { name: "EMD Por fazer" })).toBeInTheDocument();
		expect(screen.queryByText("EMD guardado.")).not.toBeInTheDocument();
	});

	it("shows nothing for an athlete who is not asked for one", async () => {
		api.fetchEmd.mockResolvedValue({ ...todo, applies: false });
		show();

		await waitFor(() => expect(api.fetchEmd).toHaveBeenCalled());
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});
});
