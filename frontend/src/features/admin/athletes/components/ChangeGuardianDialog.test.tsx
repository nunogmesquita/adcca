import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { changeGuardian } from "@/api/athleteLifecycle";
import { fetchParentById, searchParents } from "@/api/parents";
import { ChangeGuardianDialog } from "./ChangeGuardianDialog";

vi.mock("@/api/athleteLifecycle", () => ({ changeGuardian: vi.fn() }));
vi.mock("@/api/parents", () => ({ searchParents: vi.fn(), fetchParentById: vi.fn() }));
vi.mock("@/api/coaches", () => ({
	fetchCoaches: vi.fn(async () => [
		{ id: "c-1", name: "Rui Sá", fullName: "Rui Sá", email: "rui@x.pt", active: true },
	]),
}));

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
	it("makes a coach the guardian, asking for the relation", async () => {
		const onChanged = show();

		await userEvent.click(screen.getByRole("radio", { name: "Treinador/a" }));
		await userEvent.type(screen.getByPlaceholderText("Pesquisar treinador por nome..."), "rui");
		await userEvent.click(await screen.findByText("Rui Sá"));
		const confirm = screen.getByRole("button", { name: "Mudar" });
		expect(confirm).toBeDisabled();
		await userEvent.selectOptions(screen.getByRole("combobox", { name: /Parentesco/ }), "PAI");
		await userEvent.click(confirm);

		expect(changeGuardian).toHaveBeenCalledWith("a-1", { coachId: "c-1", relation: "PAI" });
		await waitFor(() => expect(onChanged).toHaveBeenCalled());
	});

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
		await userEvent.click(screen.getByLabelText("Novo encarregado de educação"));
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
