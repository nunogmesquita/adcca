import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/api/http";
import { replacePortalDocument } from "@/api/parentPortal";
import { todayIso } from "@/utils/dateUtils";
import { DocumentReplaceDialog } from "./DocumentReplaceDialog";

vi.mock("@/api/parentPortal", () => ({
	PORTAL_STALE: "PORTAL_STALE",
	replacePortalDocument: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/hooks/useActiveSeason", () => ({
	useActiveSeason: () => ({ season: "2026/2027", endDate: "2027-07-31", loading: false }),
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const nextYear = `${Number(todayIso().slice(0, 4)) + 1}-12-31`;

function show(docType: "PHOTO" | "CITIZEN_CARD") {
	const onSaved = vi.fn();
	render(
		<DocumentReplaceDialog
			athleteId="a"
			childName="Tomás Silva"
			docType={docType}
			onClose={vi.fn()}
			onSaved={onSaved}
		/>,
	);
	return onSaved;
}

describe("DocumentReplaceDialog", () => {
	it("sends a new card with its expiry date", async () => {
		const onSaved = show("CITIZEN_CARD");
		const file = new File(["x"], "cc.jpg", { type: "image/jpeg" });
		expect(screen.getByRole("dialog", { name: /Tomás/ })).toBeInTheDocument();

		await userEvent.upload(screen.getByLabelText("Ficheiro"), file);
		expect(screen.getByRole("button", { name: "Enviar" })).toBeDisabled();
		await userEvent.type(screen.getByLabelText(/Válido até/), nextYear);
		await userEvent.click(screen.getByRole("button", { name: "Enviar" }));

		await waitFor(() => expect(onSaved).toHaveBeenCalled());
		expect(replacePortalDocument).toHaveBeenCalledWith("a", "CITIZEN_CARD", file, nextYear);
	});

	it("sends a photo with just the file, and takes only JPG or PNG", async () => {
		show("PHOTO");

		expect(screen.queryByLabelText(/Válido até/)).not.toBeInTheDocument();
		expect(screen.getByLabelText("Ficheiro")).toHaveAttribute("accept", "image/jpeg,image/png");
		await userEvent.upload(
			screen.getByLabelText("Ficheiro"),
			new File(["x"], "f.png", { type: "image/png" }),
		);
		expect(screen.getByRole("button", { name: "Enviar" })).toBeEnabled();
	});

	it("asks to reload when the club changed the record meanwhile", async () => {
		vi.mocked(replacePortalDocument).mockRejectedValueOnce(
			new ApiError("conflict", 409, "PORTAL_STALE"),
		);
		show("PHOTO");

		await userEvent.upload(
			screen.getByLabelText("Ficheiro"),
			new File(["x"], "f.png", { type: "image/png" }),
		);
		await userEvent.click(screen.getByRole("button", { name: "Enviar" }));

		expect(await screen.findByText(/Recarregue a página e volte a guardar/)).toBeInTheDocument();
	});
});
