import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReadOnlyProvider } from "@/contexts/ReadOnlyContext";
import { t } from "@/i18n";
import { AdminDetailPage } from "./AdminDetailPage";

afterEach(() => cleanup());

function renderPage(readOnly: boolean) {
	return render(
		<ReadOnlyProvider readOnly={readOnly}>
			<AdminDetailPage
				backLabel="Back"
				onBack={vi.fn()}
				title="Athlete"
				onEdit={vi.fn()}
				onDelete={vi.fn()}
				extraActions={<button type="button">Extra</button>}
			>
				<p>body</p>
			</AdminDetailPage>
		</ReadOnlyProvider>,
	);
}

describe("AdminDetailPage", () => {
	it("offers edit, delete and extra actions to admins", () => {
		renderPage(false);

		expect(screen.getByText(t("common.edit"))).toBeTruthy();
		expect(screen.getByText(t("common.delete"))).toBeTruthy();
		expect(screen.getByText("Extra")).toBeTruthy();
	});

	it("hides every action in the read-only coach panel", () => {
		renderPage(true);

		expect(screen.queryByText(t("common.edit"))).toBeNull();
		expect(screen.queryByText(t("common.delete"))).toBeNull();
		expect(screen.queryByText("Extra")).toBeNull();
		expect(screen.getByText("body")).toBeTruthy();
	});
});
