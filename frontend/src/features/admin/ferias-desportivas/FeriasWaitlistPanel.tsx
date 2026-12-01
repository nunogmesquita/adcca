import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import {
	confirmFeriasWaiting,
	type FeriasWaiting,
	fetchFeriasWaitlist,
} from "@/api/adminFeriasDesportivas";
import { Button } from "@/components/ui";
import { reportRequestFailure } from "@/components/ui/ErrorToast";
import { t } from "@/i18n";
import { formatDateTime, formatDayShort } from "@/utils/dateUtils";

/**
 * The edition's waiting list, oldest first: the days each child waits for and the places offered
 * to them. The admin can confirm a child's days that have a place, ahead of the queue.
 */
export function FeriasWaitlistPanel({
	editionId,
	onChanged,
}: Readonly<{ editionId: string; onChanged: () => void }>) {
	const [waiting, setWaiting] = useState<FeriasWaiting[]>([]);

	const load = useCallback(() => {
		fetchFeriasWaitlist(editionId).then(setWaiting).catch(reportRequestFailure);
	}, [editionId]);

	useEffect(load, [load]);

	// One click at a time: a double click would confirm twice.
	const [busy, setBusy] = useState<string | null>(null);

	async function confirm(id: string) {
		setBusy(id);
		try {
			await confirmFeriasWaiting(id);
			load();
			onChanged();
		} catch (err) {
			reportRequestFailure(err);
		} finally {
			setBusy(null);
		}
	}

	if (waiting.length === 0) return null;
	return (
		<section className="mt-4 border border-outline bg-surface p-4">
			<h2 className="text-sm font-semibold text-on-surface">
				{t("admin.feriasDesportivas.waitlist.title")} ({waiting.length})
			</h2>
			<ol className="mt-2 divide-y divide-border">
				{waiting.map((w) => (
					<li
						key={w.enrollmentId}
						className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
					>
						<span className="min-w-0">
							<Link
								to={`/admin/ferias-desportivas/${w.enrollmentId}`}
								className="font-medium text-primary hover:underline"
							>
								{w.childName}
							</Link>{" "}
							<span className="text-text-muted">· {w.days.map(formatDayShort).join(", ")}</span>
							{w.offerDays.length > 0 && (
								<span className="block text-xs text-secondary-ink">
									{t("admin.feriasDesportivas.waitlist.offered", {
										days: w.offerDays.map(formatDayShort).join(", "),
										deadline: formatDateTime(w.offerExpiresAt),
									})}
								</span>
							)}
						</span>
						<Button
							variant="outline"
							size="sm"
							disabled={busy !== null}
							onClick={() => confirm(w.enrollmentId)}
						>
							{t("admin.feriasDesportivas.waitlist.confirm")}
						</Button>
					</li>
				))}
			</ol>
		</section>
	);
}
