import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { UpdateAthleteRequest } from "@/api/athletes";
import { AthleteGuardianFields, AthletePersonalFields } from "./AthleteForm";

// Data the screen loads on the side, not what these tests are about: it fails as it would offline.
vi.mock("@/api/client", async (original) => ({
	...(await original<typeof import("@/api/client")>()),
	fetchActiveSeason: vi.fn().mockRejectedValue(new Error("not under test")),
}));

afterEach(cleanup);

const form = {
	name: "Tomás Silva",
	birthDate: "2016-02-14",
	gender: "M",
	schoolYear: "ANO_5",
	nif: null,
	cc: null,
	ccValidity: null,
	address: "Rua das Flores 12",
	zipCode: null,
	city: null,
	phone: null,
	height: null,
	weight: null,
	isCaldinhasStudent: true,
	parent: {
		name: "João Silva",
		email: "joao@test.com",
		phone: "912000001",
		nif: null,
		cc: null,
		ccValidity: null,
		relation: "PAI",
		whatsAppConsent: true,
	},
} as unknown as UpdateAthleteRequest;

function Both({ hideIdentity = false }: Readonly<{ hideIdentity?: boolean }>) {
	return (
		<>
			<AthletePersonalFields
				form={form}
				editing={false}
				onChange={vi.fn()}
				hideIdentity={hideIdentity}
			/>
			<AthleteGuardianFields
				form={form}
				editing={false}
				onChange={vi.fn()}
				hideIdentity={hideIdentity}
			/>
		</>
	);
}

describe("AthleteForm", () => {
	it("leaves out the athlete's and the guardian's NIF and CC for a coach", () => {
		render(
			<MemoryRouter>
				<Both hideIdentity />
			</MemoryRouter>,
		);
		expect(screen.getByText("Rua das Flores 12")).toBeInTheDocument();
		expect(screen.queryByText("NIF")).not.toBeInTheDocument();
		expect(screen.queryByText("Validade CC")).not.toBeInTheDocument();
	});

	it("shows them to the admin", () => {
		render(
			<MemoryRouter>
				<Both />
			</MemoryRouter>,
		);
		expect(screen.getAllByText("NIF").length).toBe(2);
	});
});

describe("AthletePersonalFields image consent", () => {
	it("is set like the Caldinhas box once the athlete has an enrolment", async () => {
		const onChange = vi.fn();
		render(
			<AthletePersonalFields
				form={{ ...form, imageConsent: null }}
				editing
				onChange={onChange}
				imageConsentEditable
			/>,
		);

		await userEvent.click(screen.getByLabelText("Autorização de imagem"));

		expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ imageConsent: true }));
	});

	it("explains why it cannot be set before the first enrolment", () => {
		render(
			<AthletePersonalFields form={{ ...form, imageConsent: null }} editing onChange={vi.fn()} />,
		);

		expect(screen.queryByLabelText("Autorização de imagem")).toBeNull();
		expect(screen.getByText(/depois da primeira inscrição/)).toBeInTheDocument();
	});

	it("is left out of a form without it, like the create form", () => {
		render(<AthletePersonalFields form={form} editing onChange={vi.fn()} imageConsentEditable />);
		expect(screen.queryByText("Autorização de imagem")).toBeNull();
	});
});
