import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { UpdateParentRequest } from "@/api/parents";
import { ParentFields as ParentForm } from "./ParentForm";

// Data the screen loads on the side, not what these tests are about: it fails as it would offline.
vi.mock("@/api/client", async (original) => ({
	...(await original<typeof import("@/api/client")>()),
	fetchActiveSeason: vi.fn().mockRejectedValue(new Error("not under test")),
}));

const form: UpdateParentRequest = {
	name: "Rui Silva",
	email: "rui@test.com",
	relation: "PAI",
	whatsAppConsent: false,
};

afterEach(cleanup);

describe("ParentForm coach-child discount", () => {
	it("shows the discount as decided, never as a box to tick, with its rule in a tooltip", async () => {
		render(<ParentForm form={form} editing onChange={vi.fn()} coachChild />);

		expect(screen.queryByRole("checkbox", { name: "Desconto filho de treinador" })).toBeNull();
		expect(screen.getByText("Desconto filho de treinador")).toBeInTheDocument();
		expect(screen.getByText("Sim")).toBeInTheDocument();
		expect(screen.queryByText(/associado a um treinador ou staff ativo/)).toBeNull();

		await userEvent.click(screen.getByRole("button", { name: /Desconto filho de treinador/ }));
		expect(await screen.findByText(/associado a um treinador ou staff ativo/)).toBeInTheDocument();
	});

	it("says no when neither a coach match nor a link applies", () => {
		render(<ParentForm form={form} editing={false} onChange={vi.fn()} />);

		expect(screen.getAllByText("Não").length).toBeGreaterThan(0);
	});
});

describe("ParentForm for a coach", () => {
	it("leaves out NIF, CC and the discount instead of listing them as blank", () => {
		render(<ParentForm form={form} editing={false} onChange={vi.fn()} forCoach />);
		expect(screen.queryByText("NIF")).not.toBeInTheDocument();
		expect(screen.queryByText("CC")).not.toBeInTheDocument();
		expect(screen.queryByText("Desconto filho de treinador")).not.toBeInTheDocument();
		expect(screen.getByText("Rui Silva")).toBeInTheDocument();
	});
});
