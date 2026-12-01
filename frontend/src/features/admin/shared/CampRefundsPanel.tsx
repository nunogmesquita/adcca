import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import {
	type CampKind,
	type CampRefund,
	campEnrollmentPath,
	fetchCampRefunds,
	markCampRefunded,
} from "@/api/campRefunds";
import { Button } from "@/components/ui";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { t } from "@/i18n";
import { money } from "@/utils/money";

interface CampRefundsPanelProps {
	kind: CampKind;
	editionId: string;
}

/**
 * The edition's refunds the club still has to make by hand (Férias days removed, bookings or
 * Colónias places cancelled after paying). Marking one refunded takes it off the list and the bell.
 */
export function CampRefundsPanel({ kind, editionId }: Readonly<CampRefundsPanelProps>) {
	const [refunds, setRefunds] = useState<CampRefund[]>([]);
	const [busy, setBusy] = useState<string | null>(null);

	const load = useCallback(() => {
		fetchCampRefunds(kind, editionId).then(setRefunds).catch(reportRequestFailure);
	}, [kind, editionId]);

	useEffect(load, [load]);

	async function markDone(id: string) {
		setBusy(id);
		try {
			await markCampRefunded(id);
			setRefunds((prev) => prev.filter((r) => r.id !== id));
		} catch (err) {
			reportRequestFailure(err);
		} finally {
			setBusy(null);
		}
	}

	if (refunds.length === 0) return null;
	return (
		<section className="mt-4 border border-status-warning-text/40 bg-surface p-4">
			<h2 className="text-sm font-semibold text-on-surface">
				{t("admin.campRefunds.title")} ({refunds.length})
			</h2>
			<ul className="mt-2 divide-y divide-border">
				{refunds.map((refund) => (
					<li
						key={refund.id}
						className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
					>
						<span>
							<Link
								to={campEnrollmentPath(refund.kind, refund.enrollmentId)}
								className="font-medium text-primary hover:underline"
							>
								{refund.childName}
							</Link>{" "}
							<span className="text-text-muted">
								· {money(refund.amount)} · {refund.reason}
							</span>
						</span>
						<Button
							variant="outline"
							size="sm"
							disabled={busy === refund.id}
							onClick={() => markDone(refund.id)}
						>
							{t("admin.campRefunds.markDone")}
						</Button>
					</li>
				))}
			</ul>
		</section>
	);
}
