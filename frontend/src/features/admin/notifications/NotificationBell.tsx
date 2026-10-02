import { useState } from "react";
import { Link } from "react-router";
import { dismissDuplicateReview } from "@/api/duplicateReviews";
import { useDuplicateReviews } from "@/hooks/useDuplicateReviews";
import { t } from "@/i18n";

/**
 * Admin notification bell. First (and currently only) producer: pending duplicate-athlete reviews.
 * Shows a badge with the pending count and a panel listing each suspected pair, with links to both
 * athlete pages and a dismiss action.
 */
export function NotificationBell() {
	const { reviews, count, refresh } = useDuplicateReviews();
	const [open, setOpen] = useState(false);

	async function handleDismiss(id: string) {
		await dismissDuplicateReview(id);
		await refresh();
	}

	return (
		<div className="relative">
			<button
				type="button"
				onClick={() => setOpen((o) => !o)}
				className="relative flex h-8 w-8 items-center justify-center rounded-full text-text-light hover:text-primary transition cursor-pointer"
				aria-label={t("admin.notifications.title")}
			>
				<span className="material-symbols-outlined">notifications</span>
				{count > 0 && (
					<span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-white">
						{count}
					</span>
				)}
			</button>

			{open && (
				<>
					<button
						type="button"
						aria-hidden="true"
						tabIndex={-1}
						className="fixed inset-0 z-30 cursor-default"
						onClick={() => setOpen(false)}
					/>
					<div className="absolute right-0 z-40 mt-2 w-80 rounded-xl border border-border bg-surface shadow-xl">
						<div className="border-b border-border px-4 py-3">
							<h3 className="text-sm font-semibold text-on-surface">
								{t("admin.notifications.duplicatesTitle")}
							</h3>
						</div>
						{count === 0 ? (
							<p className="px-4 py-6 text-center text-xs text-text-light">
								{t("admin.notifications.empty")}
							</p>
						) : (
							<ul className="max-h-96 divide-y divide-border overflow-y-auto">
								{reviews.map((r) => (
									<li key={r.id} className="px-4 py-3 space-y-2">
										<p className="text-xs text-text-light">
											{t("admin.notifications.duplicateLine")}
										</p>
										<div className="flex flex-col gap-1 text-sm">
											<Link
												to={`/admin/atletas/${r.newAthleteId}`}
												className="font-medium text-primary hover:underline"
												onClick={() => setOpen(false)}
											>
												{r.newAthleteName}
											</Link>
											<Link
												to={`/admin/atletas/${r.matchedAthleteId}`}
												className="font-medium text-primary hover:underline"
												onClick={() => setOpen(false)}
											>
												{r.matchedAthleteName}
											</Link>
										</div>
										<button
											type="button"
											onClick={() => handleDismiss(r.id)}
											className="text-xs font-medium text-text-light hover:text-primary transition cursor-pointer"
										>
											{t("admin.notifications.dismiss")}
										</button>
									</li>
								))}
							</ul>
						)}
					</div>
				</>
			)}
		</div>
	);
}
