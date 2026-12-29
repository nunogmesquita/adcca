import { useState } from "react";
import { FormDialog } from "@/components/ui";
import { statusLabel } from "@/components/ui/status";
import { t } from "@/i18n";

const STATUSES = ["PENDING", "AWAITING", "COMPLETED", "CANCELLED"] as const;
export type BulkStatus = (typeof STATUSES)[number];

interface BulkStatusDialogProps {
	/** How many orders the change applies to. */
	count: number;
	/** The statuses on offer; every one an admin can set by hand unless given. */
	statuses?: readonly BulkStatus[];
	onClose: () => void;
	onApply: (status: BulkStatus) => Promise<void>;
}

/** Picks the status to give every selected order. */
export function BulkStatusDialog({
	count,
	statuses = STATUSES,
	onClose,
	onApply,
}: Readonly<BulkStatusDialogProps>) {
	const [status, setStatus] = useState<BulkStatus | null>(null);

	return (
		<FormDialog
			title={t("admin.equipment.bulkStatusLabel")}
			description={t("table.selectedCount", { count: String(count) })}
			submitLabel={t("admin.equipment.bulkApply")}
			submittingLabel={t("common.processing")}
			submitDisabled={!status}
			onSubmit={() => status && onApply(status)}
			onClose={onClose}
		>
			<fieldset>
				<legend className="sr-only">{t("admin.equipment.bulkStatusLabel")}</legend>
				<div className="-mx-2">
					{statuses.map((s) => (
						<label
							key={s}
							className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-2 text-base text-on-surface hover:bg-bg-light"
						>
							<input
								type="radio"
								name="bulk-status"
								checked={status === s}
								onChange={() => setStatus(s)}
								className="h-5 w-5 cursor-pointer accent-navy-fill"
							/>
							{statusLabel("equipmentOrder", s)}
						</label>
					))}
				</div>
			</fieldset>
		</FormDialog>
	);
}
