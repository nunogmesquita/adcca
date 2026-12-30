import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	type AthleteArchivePreview,
	archiveAthlete,
	fetchArchivePreview,
} from "@/api/athleteLifecycle";
import { ArchiveAthleteDialog } from "./ArchiveAthleteDialog";

vi.mock("@/api/athleteLifecycle", () => ({
	fetchArchivePreview: vi.fn(),
	archiveAthlete: vi.fn(),
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const preview: AthleteArchivePreview = {
	athleteName: "Rita",
	enrollments: [
		{
			enrollmentId: "enr-1",
			label: "Futsal - Benjamins",
			status: "ACTIVE",
			invoices: [
				{
					invoiceId: "inv-1",
					referenceMonth: "2026-10",
					status: "PAID",
					enrollmentAmount: 28,
					allowedActions: ["KEEP", "CREDIT"],
				},
			],
		},
		{ enrollmentId: "enr-2", label: "Xadrez - Iniciação", status: "WAITLISTED", invoices: [] },
	],
	pendingPurchases: ["Colónias - Verão (Rita)"],
	parentArchived: true,
};

function show(p: AthleteArchivePreview = preview) {
	vi.mocked(fetchArchivePreview).mockResolvedValue(p);
	vi.mocked(archiveAthlete).mockResolvedValue();
	const onArchived = vi.fn();
	render(
		<ArchiveAthleteDialog
			athleteId="a-1"
			athleteName="Rita"
			athleteGender="F"
			onClose={vi.fn()}
			onArchived={onArchived}
		/>,
	);
	return onArchived;
}

describe("ArchiveAthleteDialog", () => {
	it("lists what the archive cancels, the parent going too and the purchases left alone", async () => {
		show();

		expect(await screen.findByText("Futsal - Benjamins")).toBeInTheDocument();
		expect(screen.getByText("Xadrez - Iniciação")).toBeInTheDocument();
		expect(screen.getByText(/também fica arquivado/)).toBeInTheDocument();
		expect(screen.getByText("Colónias - Verão (Rita)")).toBeInTheDocument();
	});

	it("archives with the invoice decisions of the enrollments that have invoices", async () => {
		const onArchived = show();

		await userEvent.selectOptions(
			await screen.findByLabelText("O que fazer com a fatura de outubro"),
			"CREDIT",
		);
		await userEvent.click(screen.getByRole("button", { name: "Arquivar" }));

		await waitFor(() => expect(onArchived).toHaveBeenCalled());
		expect(archiveAthlete).toHaveBeenCalledWith("a-1", [
			{
				enrollmentId: "enr-1",
				adjustments: [{ invoiceId: "inv-1", action: "CREDIT", amount: 28 }],
			},
		]);
	});

	it("keeps a separate decision per enrollment when both are on the same invoice", async () => {
		const shared = {
			invoiceId: "inv-9",
			referenceMonth: "2026-10",
			status: "SENT",
			enrollmentAmount: 28,
			allowedActions: ["KEEP", "DISABLE", "CHANGE_VALUE"] as const,
		};
		const onArchived = show({
			...preview,
			enrollments: [
				{
					enrollmentId: "enr-1",
					label: "Futsal",
					status: "ACTIVE",
					invoices: [{ ...shared, allowedActions: [...shared.allowedActions] }],
				},
				{
					enrollmentId: "enr-2",
					label: "Xadrez",
					status: "ACTIVE",
					invoices: [
						{ ...shared, enrollmentAmount: 24.3, allowedActions: [...shared.allowedActions] },
					],
				},
			],
		});

		const [futsal] = await screen.findAllByLabelText("O que fazer com a fatura de outubro");
		await userEvent.selectOptions(futsal as HTMLElement, "DISABLE");
		expect(
			screen
				.getAllByLabelText("O que fazer com a fatura de outubro")
				.map((s) => (s as HTMLSelectElement).value),
		).toEqual(["DISABLE", "KEEP"]);
		await userEvent.click(screen.getByRole("button", { name: "Arquivar" }));

		await waitFor(() => expect(onArchived).toHaveBeenCalled());
		expect(archiveAthlete).toHaveBeenCalledWith("a-1", [
			{ enrollmentId: "enr-1", adjustments: [{ invoiceId: "inv-9", action: "DISABLE" }] },
			{ enrollmentId: "enr-2", adjustments: [{ invoiceId: "inv-9", action: "KEEP" }] },
		]);
	});

	it("says when nothing is live", async () => {
		show({ ...preview, enrollments: [], pendingPurchases: [], parentArchived: false });

		expect(await screen.findByText(/Não tem inscrições ativas/)).toBeInTheDocument();
		expect(screen.queryByText(/também fica arquivado/)).not.toBeInTheDocument();
	});
});
