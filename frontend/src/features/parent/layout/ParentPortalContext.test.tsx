import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PortalMe } from "@/api/parentPortal";
import { ParentPortalProvider, useParentPortal } from "./ParentPortalContext";

const api = vi.hoisted(() => ({ fetchPortalMe: vi.fn() }));
vi.mock("@/api/parentPortal", async (original) => ({
	...(await original<typeof import("@/api/parentPortal")>()),
	...api,
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

function Archived() {
	return <p>{useParentPortal().me.archived ? "archived" : "active"}</p>;
}

function show(me: Partial<PortalMe>) {
	api.fetchPortalMe.mockResolvedValue({ children: [], alerts: [], ...me });
	render(
		<MemoryRouter>
			<ParentPortalProvider loading={<p>loading</p>} error={() => <p>error</p>}>
				<Archived />
			</ParentPortalProvider>
		</MemoryRouter>,
	);
}

const child = (archived: boolean) => ({ id: "c", archived }) as PortalMe["children"][number];

describe("ParentPortalProvider", () => {
	it("keeps a guardian archived while all their athletes are", async () => {
		show({ archived: true, children: [child(true), child(true)] });

		expect(await screen.findByText("archived")).toBeInTheDocument();
	});

	it("does not call a guardian archived once an athlete is back", async () => {
		show({ archived: true, children: [child(true), child(false)] });

		expect(await screen.findByText("active")).toBeInTheDocument();
	});
});
