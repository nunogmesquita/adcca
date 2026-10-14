import { useState } from "react";
import { Link } from "react-router";
import { type DuplicateReview, dismissDuplicateReview } from "@/api/duplicateReviews";
import { useAdminNotifications } from "@/hooks/useAdminNotifications";
import { t } from "@/i18n";

/**
 * Admin notification bell. Shows a badge with the number of items needing action and a panel with
 * one section per alert type (currently: suspected duplicate athletes).
 */
export function NotificationBell() {
	const { notifications, refresh } = useAdminNotifications();
	const [open, setOpen] = useState(false);
	const { badgeCount, duplicates } = notifications;
	const isEmpty = duplicates.total === 0;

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
				{badgeCount > 0 && (
					<span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-white">
						{badgeCount}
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
					<div className="absolute right-0 z-40 mt-2 w-80 max-h-[32rem] overflow-y-auto rounded-xl border border-border bg-surface shadow-xl">
						{isEmpty ? (
							<p className="px-4 py-6 text-center text-xs text-text-light">
								{t("admin.notifications.empty")}
							</p>
						) : (
							duplicates.total > 0 && (
								<section>
									<SectionHeader
										title={t("admin.notifications.duplicatesTitle")}
										total={duplicates.total}
									/>
									<ul className="divide-y divide-border">
										{duplicates.items.map((r) => (
											<DuplicateItem
												key={r.id}
												review={r}
												onNavigate={() => setOpen(false)}
												onDismiss={() => handleDismiss(r.id)}
											/>
										))}
									</ul>
								</section>
							)
						)}
					</div>
				</>
			)}
		</div>
	);
}

function SectionHeader({ title, total }: { title: string; total: number }) {
	return (
		<div className="sticky top-0 flex items-center justify-between border-b border-border bg-surface px-4 py-3">
			<h3 className="text-sm font-semibold text-on-surface">{title}</h3>
			<span className="text-xs text-text-light">{total}</span>
		</div>
	);
}

function DuplicateItem({
	review,
	onNavigate,
	onDismiss,
}: {
	review: DuplicateReview;
	onNavigate: () => void;
	onDismiss: () => void;
}) {
	const sameId = review.matchType === "CONFIDENT";
	return (
		<li className="px-4 py-3 space-y-2">
			{sameId && (
				<span className="inline-block rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-red-700">
					{t("admin.notifications.sameIdTag")}
				</span>
			)}
			<p className="text-xs text-text-light">
				{sameId ? t("admin.notifications.sameIdLine") : t("admin.notifications.duplicateLine")}
			</p>
			<div className="flex flex-col gap-1 text-sm">
				<Link
					to={`/admin/atletas/${review.newAthleteId}`}
					className="font-medium text-primary hover:underline"
					onClick={onNavigate}
				>
					{review.newAthleteName}
				</Link>
				<Link
					to={`/admin/atletas/${review.matchedAthleteId}`}
					className="font-medium text-primary hover:underline"
					onClick={onNavigate}
				>
					{review.matchedAthleteName}
				</Link>
			</div>
			<button
				type="button"
				onClick={onDismiss}
				className="text-xs font-medium text-text-light hover:text-primary transition cursor-pointer"
			>
				{t("admin.notifications.dismiss")}
			</button>
		</li>
	);
}
