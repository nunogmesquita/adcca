import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { changeGuardian } from "@/api/athleteLifecycle";
import { fetchParentById, searchParents } from "@/api/parents";
import { ChangeGuardianDialog } from "./ChangeGuardianDialog";

vi.mock("@/api/athleteLifecycle", () => ({ changeGuardian: vi.fn() }));
vi.mock("@/api/parents", () => ({ searchParents: vi.fn(), fetchParentById: vi.fn() }));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

function show(otherAthletes: { id: string }[] = [{ id: "sibling" }]) {
	vi.mocked(changeGuardian).mockResolvedValue();
	vi.mocked(fetchParentById).mockResolvedValue({
		athletes: [{ id: "a-1" }, ...otherAthletes],
	} as unknown as Awaited<ReturnType<typeof fetchParentById>>);
	const onChanged = vi.fn();
	render(
		<ChangeGuardianDialog
			athleteId="a-1"
			currentParentId="p-old"
			currentParentName="Rui Pai"
			onClose={vi.fn()}
			onChanged={onChanged}
		/>,
	);
	return onChanged;
}

describe("ChangeGuardianDialog", () => {
	it("moves the athlete to a parent picked from the search", async () => {
		vi.mocked(searchParents).mockResolvedValue([
			{
				id: "p-new",
				name: "Ana Mãe",
				email: "ana@x.pt",
				phone: null,
				relation: "MAE",
				athleteNames: [],
				athletes: [],
			},
		]);
		const onChanged = show();

		await userEvent.type(screen.getByRole("combobox"), "Ana");
		await userEvent.click(await screen.findByText("Ana Mãe"));
		await userEvent.click(screen.getByRole("button", { name: "Mudar" }));

		await waitFor(() => expect(onChanged).toHaveBeenCalled());
		expect(changeGuardian).toHaveBeenCalledWith("a-1", { parentId: "p-new" });
	});

	it("creates the new parent from the form", async () => {
		const onChanged = show([]);

		expect(await screen.findByText(/Rui Pai fica sem atletas ativos/)).toBeInTheDocument();
		await userEvent.click(screen.getByLabelText("Novo encarregado"));
		const mudar = screen.getByRole("button", { name: "Mudar" });
		expect(mudar).toBeDisabled();
		await userEvent.type(screen.getByLabelText(/^Nome/), "Tia Nova");
		await userEvent.type(screen.getByLabelText(/^Email/), "tia@x.pt");
		await userEvent.selectOptions(screen.getByLabelText(/^Parentesco/), "OUTRO");
		await userEvent.click(mudar);

		await waitFor(() => expect(onChanged).toHaveBeenCalled());
		expect(changeGuardian).toHaveBeenCalledWith("a-1", {
			newParent: {
				name: "Tia Nova",
				email: "tia@x.pt",
				phone: undefined,
				relation: "OUTRO",
				whatsAppConsent: false,
			},
		});
	});
});
