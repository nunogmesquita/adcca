import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { updatePortalConsents } from "@/api/parentPortal";
import { ConsentRow } from "./ConsentRow";

vi.mock("@/api/parentPortal", async (original) => ({
	...(await original<typeof import("@/api/parentPortal")>()),
	updatePortalConsents: vi.fn().mockResolvedValue(undefined),
}));

afterEach(cleanup);

describe("ConsentRow", () => {
	it("withdraws a given consent after confirming", async () => {
		const onChanged = vi.fn();
		render(
			<ul>
				<ConsentRow
					athleteId="a"
					childName="Tomás"
					kind="physical"
					given
					at="2026-09-12"
					editable
					onChanged={onChanged}
				/>
			</ul>,
		);

		fireEvent.click(screen.getByRole("button", { name: "Retirar" }));
		fireEvent.click(screen.getAllByRole("button", { name: "Retirar" }).at(-1) as HTMLElement);

		await waitFor(() => expect(onChanged).toHaveBeenCalled());
		expect(updatePortalConsents).toHaveBeenCalledWith("a", { physical: false });
	});

	it("offers no button for a child who left the club", () => {
		render(
			<ul>
				<ConsentRow
					athleteId="a"
					childName="Tomás"
					kind="image"
					given={false}
					at={null}
					editable={false}
					onChanged={vi.fn()}
				/>
			</ul>,
		);
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
		expect(screen.getByText("Não dada")).toBeInTheDocument();
	});
});
