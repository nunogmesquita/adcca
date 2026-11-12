import { act, cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PortalCampOptions } from "@/api/parentPortal";
import { ParentLayout } from "./ParentLayout";

const api = vi.hoisted(() => ({
	fetchPortalMe: vi.fn(),
	fetchPortalCampOptions: vi.fn(),
}));
vi.mock("@/api/parentPortal", async (original) => ({
	...(await original<typeof import("@/api/parentPortal")>()),
	...api,
}));
vi.mock("@/api/parentVerification", () => ({
	getParentVerificationToken: () => "token",
	clearParentVerificationToken: vi.fn(),
}));

beforeEach(() => {
	api.fetchPortalMe.mockResolvedValue({
		name: "Ana Ferreira",
		children: [],
		alerts: [],
	});
});
afterEach(cleanup);

async function show(options: PortalCampOptions) {
	api.fetchPortalCampOptions.mockResolvedValue(options);
	render(
		<MemoryRouter initialEntries={["/encarregado"]}>
			<Routes>
				<Route path="/encarregado" element={<ParentLayout />}>
					<Route index element={<p>Início da família</p>} />
				</Route>
			</Routes>
		</MemoryRouter>,
	);
	await screen.findByText("Início da família");
	await act(async () => {});
}

describe("ParentLayout camps entry", () => {
	it("is there when an open edition suits a child", async () => {
		await show({ feriasDesportivas: true, colonias: false, hasBookings: false });

		expect(
			(await screen.findAllByRole("link", { name: /Férias e Colónias/ })).length,
		).toBeGreaterThan(0);
	});

	it("is there while the family has bookings to see", async () => {
		await show({ feriasDesportivas: false, colonias: false, hasBookings: true });

		expect(
			(await screen.findAllByRole("link", { name: /Férias e Colónias/ })).length,
		).toBeGreaterThan(0);
	});

	it("is left out when nothing is open for the children and there are no bookings", async () => {
		await show({ feriasDesportivas: false, colonias: false, hasBookings: false });

		expect(screen.getAllByRole("link", { name: /Equipamento/ }).length).toBeGreaterThan(0);
		expect(screen.queryByRole("link", { name: /Férias e Colónias/ })).toBeNull();
	});
});
