import { type ReactNode, useState } from "react";
import type { PickupEmailResult } from "@/api/equipment";
import { Alert, Icon, type MenuAction } from "@/components/ui";
import { t } from "@/i18n";
import { errorMessage } from "@/utils/errorMessage";
import { type BulkStatus, BulkStatusDialog } from "./BulkStatusDialog";

interface OrderBulkActionsOptions {
	updateStatus: (ids: string[], status: BulkStatus) => Promise<unknown>;
	sendPickupEmails: (ids: string[]) => Promise<PickupEmailResult>;
	/** The statuses on offer; every one an admin can set by hand unless given. */
	statuses?: readonly BulkStatus[];
	refresh: () => void;
}

interface OrderBulkActions {
	/** For DataTable's bulkActions. */
	bulkActions: (selectedIds: Set<string>, clearSelection: () => void) => MenuAction[];
	/** How the last one went, to show above the table. */
	feedback: ReactNode;
	/** The status picker, to render once on the page. */
	dialog: ReactNode;
}

/** What an orders list does to several orders at once: change the status, send the pick-up email. */
export function useOrderBulkActions({
	updateStatus,
	sendPickupEmails,
	statuses,
	refresh,
}: OrderBulkActionsOptions): OrderBulkActions {
	// The status dialog acts on the selection it was opened with.
	const [target, setTarget] = useState<{ ids: string[]; clear: () => void } | null>(null);
	const [result, setResult] = useState<{ tone: "success" | "danger"; message: string } | null>(
		null,
	);

	async function applyStatus(status: BulkStatus) {
		if (!target) return;
		try {
			await updateStatus(target.ids, status);
			setResult({
				tone: "success",
				message: t("admin.equipment.bulkStatusDone", { count: String(target.ids.length) }),
			});
			target.clear();
			refresh();
		} catch (err) {
			setResult({
				tone: "danger",
				message: errorMessage(err, t("admin.equipment.bulkStatusFailed")),
			});
		}
		setTarget(null);
	}

	async function sendEmails(ids: string[], clear: () => void) {
		setResult(null);
		try {
			const { sent, skipped, failed } = await sendPickupEmails(ids);
			setResult({
				tone: failed > 0 ? "danger" : "success",
				message: t("admin.equipment.pickup.summary", {
					sent: String(sent),
					skipped: String(skipped),
					failed: String(failed),
				}),
			});
			clear();
			refresh();
		} catch (err) {
			setResult({
				tone: "danger",
				message: errorMessage(err, t("admin.equipment.pickup.bulkFailed")),
			});
		}
	}

	return {
		bulkActions: (selectedIds, clear) => [
			{
				key: "status",
				label: t("admin.equipment.bulkStatusLabel"),
				icon: "sync_alt",
				onSelect: () => setTarget({ ids: [...selectedIds], clear }),
			},
			{
				key: "pickup",
				label: t("admin.equipment.pickup.bulkSend"),
				icon: "mail",
				onSelect: () => void sendEmails([...selectedIds], clear),
			},
		],
		feedback: result && (
			<Alert
				tone={result.tone}
				className="mb-3"
				action={
					<button
						type="button"
						onClick={() => setResult(null)}
						aria-label={t("common.close")}
						className="-m-2 flex h-11 w-11 cursor-pointer items-center justify-center"
					>
						<Icon name="close" />
					</button>
				}
			>
				{result.message}
			</Alert>
		),
		dialog: (
			<BulkStatusDialog
				open={target !== null}
				count={target?.ids.length ?? 0}
				statuses={statuses}
				onClose={() => setTarget(null)}
				onApply={applyStatus}
			/>
		),
	};
}
