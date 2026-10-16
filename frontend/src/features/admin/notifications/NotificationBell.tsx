import { useState } from "react";
import { Link } from "react-router";
import {
	type CcExpiryNotification,
	type LicenseExpiryNotification,
	requestCcRenewal,
} from "@/api/adminNotifications";
import { type DuplicateReview, dismissDuplicateReview } from "@/api/duplicateReviews";
import { CC_ALERT_FILTER } from "@/features/admin/athletes/athletes.config";
import { useAdminNotifications } from "@/hooks/useAdminNotifications";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";

/**
 * Admin notification bell. Shows a badge with the number of items needing action and a panel with
 * one section per alert type: suspected duplicate athletes and expiring CCs.
 */
export function NotificationBell() {
	const { notifications, refresh } = useAdminNotifications();
	const [open, setOpen] = useState(false);
	const { badgeCount, duplicates, ccExpiry } = notifications;
	const licenseExpiry = notifications.licenseExpiry ?? { total: 0, items: [] };
	const isEmpty = duplicates.total === 0 && ccExpiry.total === 0 && licenseExpiry.total === 0;
	const close = () => setOpen(false);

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
							<>
								{duplicates.total > 0 && (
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
													onNavigate={close}
													onDismiss={() => handleDismiss(r.id)}
												/>
											))}
										</ul>
									</section>
								)}
								{ccExpiry.total > 0 && (
									<section>
										<SectionHeader
											title={t("admin.notifications.ccExpiryTitle")}
											total={ccExpiry.total}
										/>
										<ul className="divide-y divide-border">
											{ccExpiry.items.map((item) => (
												<CcExpiryItem
													key={item.athleteId}
													item={item}
													onNavigate={close}
													onRequested={refresh}
												/>
											))}
										</ul>
										{ccExpiry.total > ccExpiry.items.length && (
											<Link
												to={`/admin/atletas?cc=${CC_ALERT_FILTER}`}
												onClick={close}
												className="block border-t border-border px-4 py-3 text-center text-xs font-medium text-primary hover:underline"
											>
												{t("admin.notifications.viewAll", { count: ccExpiry.total })}
											</Link>
										)}
									</section>
								)}
								{licenseExpiry.total > 0 && (
									<section>
										<SectionHeader
											title={t("admin.notifications.licenseExpiryTitle")}
											total={licenseExpiry.total}
										/>
										<ul className="divide-y divide-border">
											{licenseExpiry.items.map((item) => (
												<LicenseExpiryItem
													key={`${item.coachId}-${item.licenseType}`}
													item={item}
													onNavigate={close}
												/>
											))}
										</ul>
										{licenseExpiry.total > licenseExpiry.items.length && (
											<Link
												to="/admin/equipa-tecnica"
												onClick={close}
												className="block border-t border-border px-4 py-3 text-center text-xs font-medium text-primary hover:underline"
											>
												{t("admin.notifications.viewAll", { count: licenseExpiry.total })}
											</Link>
										)}
									</section>
								)}
							</>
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
				<span className="inline-block rounded-full bg-status-danger-bg px-2 py-0.5 text-[10px] font-semibold uppercase text-status-danger-text">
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

function CcExpiryItem({
	item,
	onNavigate,
	onRequested,
}: {
	item: CcExpiryNotification;
	onNavigate: () => void;
	onRequested: () => Promise<void>;
}) {
	const [sending, setSending] = useState(false);
	const [notice, setNotice] = useState<string | null>(null);
	const expired = item.status === "EXPIRED";
	const date = formatDate(item.ccValidity);

	async function handleRequest() {
		setSending(true);
		setNotice(null);
		try {
			const result = await requestCcRenewal(item.athleteId);
			if (!result.emailSent) setNotice(t("admin.notifications.ccRequestEmailDisabled"));
			await onRequested();
		} catch {
			setNotice(t("admin.notifications.ccRequestFailed"));
		}
		setSending(false);
	}

	return (
		<li className="px-4 py-3 space-y-1">
			<div className="flex items-center justify-between gap-2">
				<Link
					to={`/admin/atletas/${item.athleteId}`}
					className="text-sm font-medium text-primary hover:underline"
					onClick={onNavigate}
				>
					{item.athleteName}
				</Link>
				{expired && (
					<span className="rounded-full bg-status-danger-bg px-2 py-0.5 text-[10px] font-semibold uppercase text-status-danger-text">
						{t("admin.notifications.ccExpiredTag")}
					</span>
				)}
			</div>
			<p className={`text-xs ${expired ? "text-status-danger-text" : "text-text-light"}`}>
				{expired
					? t("admin.notifications.ccExpired", { date })
					: t("admin.notifications.ccExpiring", { date })}
			</p>
			<div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
				{item.renewalRequestedAt && (
					<span className="text-xs text-text-light">
						{t("admin.notifications.ccRequestedOn", {
							date: new Date(item.renewalRequestedAt).toLocaleDateString("pt-PT"),
						})}
					</span>
				)}
				<button
					type="button"
					onClick={handleRequest}
					disabled={sending}
					className="text-xs font-medium text-primary hover:underline transition cursor-pointer disabled:opacity-50"
				>
					{item.renewalRequestedAt
						? t("admin.notifications.ccResend")
						: t("admin.notifications.ccRequest")}
				</button>
			</div>
			{notice && <p className="text-xs text-text-light">{notice}</p>}
		</li>
	);
}

function LicenseExpiryItem({
	item,
	onNavigate,
}: {
	item: LicenseExpiryNotification;
	onNavigate: () => void;
}) {
	const expired = item.status === "EXPIRED";
	const date = formatDate(item.licenseValidUntil);

	return (
		<li className="px-4 py-3 space-y-1">
			<div className="flex items-center justify-between gap-2">
				<Link
					to={`/admin/equipa-tecnica/${item.coachId}`}
					className="text-sm font-medium text-primary hover:underline"
					onClick={onNavigate}
				>
					{item.coachName}
				</Link>
				{expired && (
					<span className="rounded-full bg-status-danger-bg px-2 py-0.5 text-[10px] font-semibold uppercase text-status-danger-text">
						{t("admin.notifications.ccExpiredTag")}
					</span>
				)}
			</div>
			<p className={`text-xs ${expired ? "text-status-danger-text" : "text-text-light"}`}>
				{expired
					? t("admin.notifications.licenseExpired", { type: item.licenseType, date })
					: t("admin.notifications.licenseExpiring", { type: item.licenseType, date })}
			</p>
		</li>
	);
}
