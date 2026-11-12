import { act, cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PortalCampOptions } from "@/api/parentPortal";
import { ParentCampsPage } from "./ParentCampsPage";

const api = vi.hoisted(() => ({
	fetchPortalCamps: vi.fn(),
	fetchPortalCampOptions: vi.fn(),
}));
vi.mock("@/api/parentPortal", async (original) => ({
	...(await original<typeof import("@/api/parentPortal")>()),
	...api,
}));

beforeEach(() => {
	api.fetchPortalCamps.mockResolvedValue([]);
});
afterEach(cleanup);

async function show(options: PortalCampOptions) {
	api.fetchPortalCampOptions.mockResolvedValue(options);
	render(
		<MemoryRouter>
			<ParentCampsPage />
		</MemoryRouter>,
	);
	await screen.findByText(/Ainda não inscreveu ninguém/);
	await act(async () => {});
}

describe("ParentCampsPage", () => {
	it("offers only the camps the family can sign up for", async () => {
		await show({ feriasDesportivas: true, colonias: false, hasBookings: false });

		expect(
			await screen.findByRole("link", { name: "Inscrever nas Férias Desportivas" }),
		).toBeInTheDocument();
		expect(screen.queryByRole("link", { name: "Inscrever nas Colónias" })).toBeNull();
	});

	it("offers none when no open edition suits the children", async () => {
		await show({ feriasDesportivas: false, colonias: false, hasBookings: true });

		expect(screen.queryByRole("link")).toBeNull();
	});
});
