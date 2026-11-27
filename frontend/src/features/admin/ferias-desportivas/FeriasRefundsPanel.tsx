import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import {
	type FeriasRefund,
	fetchFeriasRefunds,
	markFeriasRefunded,
} from "@/api/adminFeriasDesportivas";
import { Button } from "@/components/ui";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { t } from "@/i18n";
import { money } from "@/utils/money";

/**
 * The edition's Férias refunds the club still has to make by hand (days removed or bookings
 * cancelled after paying). Marking one refunded takes it off the list and the bell.
 */
export function FeriasRefundsPanel({ editionId }: Readonly<{ editionId: string }>) {
	const [refunds, setRefunds] = useState<FeriasRefund[]>([]);

	const load = useCallback(() => {
		fetchFeriasRefunds(editionId).then(setRefunds).catch(reportRequestFailure);
	}, [editionId]);

	useEffect(load, [load]);

	async function markDone(id: string) {
		try {
			await markFeriasRefunded(id);
			setRefunds((prev) => prev.filter((r) => r.id !== id));
		} catch (err) {
			reportRequestFailure(err);
		}
	}

	if (refunds.length === 0) return null;
	return (
		<section className="mt-4 border border-status-warning-text/40 bg-surface p-4">
			<h2 className="text-sm font-semibold text-on-surface">
				{t("admin.feriasDesportivas.refunds.title")} ({refunds.length})
			</h2>
			<ul className="mt-2 divide-y divide-border">
				{refunds.map((refund) => (
					<li
						key={refund.id}
						className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
					>
						<span>
							<Link
								to={`/admin/ferias-desportivas/${refund.enrollmentId}`}
								className="font-medium text-primary hover:underline"
							>
								{refund.childName}
							</Link>{" "}
							<span className="text-text-muted">
								· {money(refund.amount)} · {refund.reason}
							</span>
						</span>
						<Button variant="outline" size="sm" onClick={() => markDone(refund.id)}>
							{t("admin.feriasDesportivas.refunds.markDone")}
						</Button>
					</li>
				))}
			</ul>
		</section>
	);
}
