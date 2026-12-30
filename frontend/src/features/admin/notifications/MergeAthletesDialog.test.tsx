import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MergeAthleteView, MergePreview } from "@/api/duplicateReviews";
import { MergeAthletesDialog } from "./MergeAthletesDialog";

const api = vi.hoisted(() => ({ fetchMergePreview: vi.fn(), mergeDuplicateReview: vi.fn() }));
vi.mock("@/api/duplicateReviews", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/api/duplicateReviews")>()),
	...api,
}));

afterEach(cleanup);

function athlete(id: string, over: Partial<MergeAthleteView> = {}): MergeAthleteView {
	return {
		id,
		name: "Ana Silva",
		birthDate: "2014-03-04",
		schoolYear: null,
		cc: null,
		ccValidity: null,
		nif: null,
		address: null,
		zipCode: null,
		city: null,
		phone: null,
		height: null,
		weight: null,
		feeOverride: null,
		parent: { id: `p-${id}`, name: `Parent ${id}`, email: `${id}@x.pt` },
		enrollmentCount: 1,
		...over,
	};
}

function preview(over: Partial<MergePreview> = {}): MergePreview {
	return {
		first: athlete("a", { phone: "911111111" }),
		second: athlete("b", { phone: "922222222", city: "Porto" }),
		conflicts: ["phone"],
		...over,
	};
}

function show(p: MergePreview = preview()) {
	api.fetchMergePreview.mockResolvedValue(p);
	api.mergeDuplicateReview.mockResolvedValue(undefined);
	const onMerged = vi.fn();
	render(<MergeAthletesDialog reviewId="r1" onClose={vi.fn()} onMerged={onMerged} />);
	return { onMerged };
}

beforeEach(() => vi.clearAllMocks());

describe("MergeAthletesDialog", () => {
	it("keeps the older record by default and sends the chosen field values and parent", async () => {
		const { onMerged } = show();
		await screen.findByRole("region", { name: "Resultado" });

		await userEvent.click(screen.getByRole("radio", { name: "Telemóvel: 911111111" }));
		await userEvent.click(screen.getByRole("radio", { name: /Parent a/ }));
		await userEvent.click(screen.getByRole("button", { name: "Juntar atletas" }));

		await waitFor(() => expect(onMerged).toHaveBeenCalled());
		expect(api.mergeDuplicateReview).toHaveBeenCalledWith("r1", {
			keepAthleteId: "b",
			fieldChoices: { phone: "OTHER" },
			parentId: "p-a",
		});
	});

	it("previews the result, filling a blank from the other record", async () => {
		show();
		await screen.findByRole("region", { name: "Resultado" });

		const result = screen.getByRole("region", { name: "Resultado" });
		expect(result).toHaveTextContent("922222222");
		expect(result).toHaveTextContent("Porto");
	});

	it("flips KEEP/OTHER when the other record is the one kept", async () => {
		show();
		await screen.findByRole("region", { name: "Resultado" });

		await userEvent.click(screen.getAllByRole("radio", { name: /Ana Silva/ })[0]!);
		await userEvent.click(screen.getByRole("button", { name: "Juntar atletas" }));

		await waitFor(() => expect(api.mergeDuplicateReview).toHaveBeenCalled());
		expect(api.mergeDuplicateReview.mock.calls[0]![1]).toMatchObject({
			keepAthleteId: "a",
			fieldChoices: { phone: "KEEP" },
		});
	});

	it("asks for no parent when both share one", async () => {
		show(
			preview({
				first: athlete("a", { parent: { id: "p", name: "Same", email: "s@x.pt" } }),
				second: athlete("b", { parent: { id: "p", name: "Same", email: "s@x.pt" } }),
				conflicts: [],
			}),
		);
		await screen.findByRole("region", { name: "Resultado" });

		expect(screen.queryByRole("group", { name: "Encarregado de educação" })).toBeNull();
		expect(screen.getByText("Os dois registos não têm dados em conflito.")).toBeInTheDocument();
	});

	it("shows the server's refusal and stays open", async () => {
		show();
		api.mergeDuplicateReview.mockRejectedValue(new Error("cancele uma das inscrições primeiro"));
		await screen.findByRole("region", { name: "Resultado" });

		await userEvent.click(screen.getByRole("button", { name: "Juntar atletas" }));

		expect(await screen.findByRole("alert")).toHaveTextContent(
			"cancele uma das inscrições primeiro",
		);
	});
});
