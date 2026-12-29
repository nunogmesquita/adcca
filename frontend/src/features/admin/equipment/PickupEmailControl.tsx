import { useState } from "react";
import type { PickupEmailResult } from "@/api/equipment";
import { Button } from "@/components/ui";
import { t } from "@/i18n";
import { formatDateTime } from "@/utils/dateUtils";
import { errorMessage } from "@/utils/errorMessage";
import { type PickupLine, PickupLinesDialog } from "./PickupLinesDialog";

interface PickupEmailControlProps {
	/** Every line of the order, in its order. */
	lines: { name: string; size: string | null; quantity: number; delivered: boolean }[];
	/** Whether there is someone to write to. */
	emailable: boolean;
	/** When the last one was sent. */
	sentAt: string | null;
	/** Sends it, for [lineIndexes] only when given. */
	send: (lineIndexes?: number[]) => Promise<PickupEmailResult>;
	/** After it was sent, to load the order again. */
	onSent: () => Promise<void>;
}

/** Sends the "ready to pick up" email, asking which articles arrived when more than one is left. */
export function PickupEmailControl({
	lines,
	emailable,
	sentAt,
	send,
	onSent,
}: Readonly<PickupEmailControlProps>) {
	const [sending, setSending] = useState(false);
	const [note, setNote] = useState<string | null>(null);
	const [choosing, setChoosing] = useState<PickupLine[] | null>(null);

	// The lines still to hand over; with more than one, the admin picks which have arrived.
	const pending: PickupLine[] = lines.flatMap((line, index) =>
		line.delivered
			? []
			: [
					{
						index,
						label: `${line.quantity > 1 ? `${line.quantity}× ` : ""}${line.name}${line.size ? `, ${line.size}` : ""}`,
					},
				],
	);

	function handleClick() {
		if (pending.length > 1) setChoosing(pending);
		else void handleSend();
	}

	async function handleSend(lineIndexes?: number[]) {
		setSending(true);
		setNote(null);
		try {
			const result = await send(lineIndexes);
			if (result.sent > 0) {
				await onSent();
				setNote(t("admin.equipment.pickup.sent"));
			} else if (result.skipped > 0) {
				setNote(t("admin.equipment.pickup.noEmail"));
			} else {
				setNote(t("admin.equipment.pickup.failed"));
			}
		} catch (err) {
			setNote(errorMessage(err, t("admin.equipment.pickup.failed")));
		} finally {
			setSending(false);
			setChoosing(null);
		}
	}

	return (
		<div className="flex flex-wrap items-center gap-x-3 gap-y-1">
			<PickupLinesDialog
				open={choosing !== null}
				lines={choosing ?? []}
				loading={sending}
				onConfirm={(indexes) => void handleSend(indexes)}
				onCancel={() => setChoosing(null)}
			/>
			{emailable ? (
				<Button
					size="sm"
					variant="outline"
					onClick={handleClick}
					disabled={sending || pending.length === 0}
				>
					{sending ? t("common.processing") : t("admin.equipment.pickup.send")}
				</Button>
			) : (
				<span className="text-xs text-text-light">{t("admin.equipment.pickup.noEmail")}</span>
			)}
			{sentAt && (
				<span className="text-xs text-text-light">
					{t("admin.equipment.pickup.notifiedOn", { date: formatDateTime(sentAt, "—") })}
				</span>
			)}
			{note && <span className="text-xs text-text-light">{note}</span>}
		</div>
	);
}
