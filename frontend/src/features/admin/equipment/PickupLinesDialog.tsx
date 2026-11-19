import { useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/ui";
import { t } from "@/i18n";

export interface PickupLine {
	/** The line's position in the order. */
	index: number;
	label: string;
}

interface PickupLinesDialogProps {
	open: boolean;
	/** The lines still to hand over; all start selected. */
	lines: PickupLine[];
	loading?: boolean;
	onConfirm: (indexes: number[]) => void;
	onCancel: () => void;
}

/** Picks which of an order's lines have arrived, for a pickup email that lists only those. */
export function PickupLinesDialog({
	open,
	lines,
	loading = false,
	onConfirm,
	onCancel,
}: Readonly<PickupLinesDialogProps>) {
	const [selected, setSelected] = useState<Set<number>>(new Set());

	useEffect(() => {
		if (open) setSelected(new Set(lines.map((l) => l.index)));
	}, [open, lines]);

	function toggle(index: number, on: boolean) {
		setSelected((prev) => {
			const next = new Set(prev);
			if (on) next.add(index);
			else next.delete(index);
			return next;
		});
	}

	return (
		<ConfirmDialog
			open={open}
			title={t("admin.equipment.pickup.chooseTitle")}
			message={t("admin.equipment.pickup.chooseMessage")}
			confirmLabel={t("admin.equipment.pickup.chooseConfirm")}
			loading={loading}
			onConfirm={() => {
				if (selected.size > 0) onConfirm(lines.map((l) => l.index).filter((i) => selected.has(i)));
			}}
			onCancel={onCancel}
		>
			<ul className="mt-3 space-y-2">
				{lines.map((line) => (
					<li key={line.index}>
						<label className="flex cursor-pointer items-center gap-2 text-sm text-on-surface">
							<input
								type="checkbox"
								checked={selected.has(line.index)}
								onChange={(e) => toggle(line.index, e.target.checked)}
								className="checkbox-primary"
							/>
							{line.label}
						</label>
					</li>
				))}
			</ul>
		</ConfirmDialog>
	);
}
