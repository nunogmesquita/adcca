import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { t } from "@/i18n";
import { ColoniasEditionForm } from "./ColoniasEditionForm";

vi.mock("@/api/adminColonias", () => ({
	createColoniasEdition: vi.fn(),
	deleteColoniasEdition: vi.fn(),
	fetchAdminColoniasEdition: vi.fn(),
	updateColoniasEdition: vi.fn(),
}));
vi.mock("@/api/seasons", () => ({ fetchSeasons: vi.fn().mockResolvedValue([]) }));

afterEach(cleanup);

describe("ColoniasEditionForm", () => {
	it("takes the price in cents, since it is money", () => {
		// When
		render(
			<MemoryRouter>
				<ColoniasEditionForm />
			</MemoryRouter>,
		);

		// Then
		const price = screen.getByLabelText(t("admin.colonias.editionForm.labelPrice"), {
			exact: false,
		});
		expect(price).toHaveAttribute("step", "0.01");
		expect(price).toHaveAttribute("min", "0");
	});
});
