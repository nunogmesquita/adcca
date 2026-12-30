import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CoGuardianSection } from "./CoGuardianSection";

const api = vi.hoisted(() => ({
	fetchCoGuardians: vi.fn(),
	addCoGuardian: vi.fn(),
	removeCoGuardian: vi.fn(),
	promoteCoGuardian: vi.fn(),
}));
vi.mock("@/api/coGuardians", () => api);
vi.mock("@/api/parents", () => ({ searchParents: vi.fn(async () => []) }));

const rui = {
	parentId: "p-co",
	name: "Rui Costa",
	email: "rui@x.pt",
	phone: null,
	relation: "PAI",
	addedAt: null,
	addedBy: null,
};

beforeEach(() => {
	api.fetchCoGuardians.mockReset().mockResolvedValue([rui]);
	api.addCoGuardian.mockReset().mockResolvedValue(rui);
	api.removeCoGuardian.mockReset().mockResolvedValue(undefined);
	api.promoteCoGuardian.mockReset().mockResolvedValue(undefined);
});

afterEach(cleanup);

function show(editable = true) {
	const onGuardianChanged = vi.fn();
	render(
		<MemoryRouter>
			<CoGuardianSection
				athleteId="a1"
				athleteName="Tomás"
				mainParentId="p-main"
				mainParentName="Ana Ferreira"
				editable={editable}
				onGuardianChanged={onGuardianChanged}
			/>
		</MemoryRouter>,
	);
	return onGuardianChanged;
}

describe("CoGuardianSection", () => {
	it("lists each co-guardian with their relation, linking to their page", async () => {
		show();

		expect(await screen.findByRole("link", { name: "Rui Costa" })).toHaveAttribute(
			"href",
			"/admin/encarregados-educacao/p-co",
		);
		expect(screen.getByText("Pai")).toBeInTheDocument();
	});

	it("removes a co-guardian after confirming", async () => {
		show();

		await userEvent.click(await screen.findByRole("button", { name: "Remover Rui Costa" }));
		await userEvent.click(screen.getByRole("button", { name: "Remover" }));

		expect(api.removeCoGuardian).toHaveBeenCalledWith("a1", "p-co");
		await waitFor(() => expect(api.fetchCoGuardians).toHaveBeenCalledTimes(2));
	});

	it("promotes a co-guardian and tells the page the guardian changed", async () => {
		const onGuardianChanged = show();

		await userEvent.click(
			await screen.findByRole("button", { name: "Tornar Rui Costa encarregado principal" }),
		);
		expect(screen.getByText(/Ana Ferreira fica como co-encarregado/)).toBeInTheDocument();
		await userEvent.click(screen.getByRole("button", { name: "Tornar principal" }));

		expect(api.promoteCoGuardian).toHaveBeenCalledWith("a1", "p-co");
		await waitFor(() => expect(onGuardianChanged).toHaveBeenCalled());
	});

	it("adds a new person from the dialog", async () => {
		api.fetchCoGuardians.mockResolvedValue([]);
		show();

		await userEvent.click(await screen.findByRole("button", { name: "Adicionar co-encarregado" }));
		await userEvent.click(screen.getByRole("radio", { name: "Nova pessoa" }));
		await userEvent.type(screen.getByRole("textbox", { name: /Nome/ }), "Rui Costa");
		await userEvent.type(screen.getByRole("textbox", { name: /Email/ }), "rui@x.pt");
		await userEvent.selectOptions(screen.getByRole("combobox", { name: /Parentesco/ }), "PAI");
		await userEvent.click(screen.getByRole("button", { name: "Adicionar" }));

		expect(api.addCoGuardian).toHaveBeenCalledWith("a1", {
			newParent: {
				name: "Rui Costa",
				email: "rui@x.pt",
				idDocumentType: "CITIZEN_CARD",
				relation: "PAI",
				whatsAppConsent: false,
			},
		});
	});

	it("shows the list without controls for an archived athlete", async () => {
		show(false);

		expect(await screen.findByRole("link", { name: "Rui Costa" })).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Adicionar co-encarregado" })).toBeNull();
		expect(screen.queryByRole("button", { name: "Remover Rui Costa" })).toBeNull();
	});
});
