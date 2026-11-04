import { fetchPortalOriginal } from "@/api/parentPortal";
import { eurosWithCents } from "@/components/charts/chartTooltip";
import { Dialog, Panel } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/utils/schoolYear";
import { usePortalData } from "../hooks/usePortalData";

const SHOWN = [
	"name",
	"birthDate",
	"nif",
	"cc",
	"ccValidity",
	"address",
	"zipCode",
	"postalCode",
	"city",
	"phone",
	"email",
];

function Fields({
	title,
	values,
}: Readonly<{ title: string; values?: Record<string, string | null> }>) {
	const rows = SHOWN.filter((key) => values?.[key]);
	if (!values || rows.length === 0) return null;
	return (
		<section>
			<h3 className="mb-1 text-sm font-semibold text-on-surface">{title}</h3>
			<dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
				{rows.map((key) => (
					<div key={key} className="contents">
						<dt className="text-text-light">{t(`parent.fields.${key as "name"}`)}</dt>
						<dd>
							{/^\d{4}-\d{2}-\d{2}$/.test(values[key] ?? "")
								? formatDate(values[key])
								: values[key]}
						</dd>
					</div>
				))}
			</dl>
		</section>
	);
}

/** What the parent sent with a submission, frozen on the day. */
export function OriginalSubmissionDialog({
	submissionId,
	onClose,
}: Readonly<{ submissionId: string; onClose: () => void }>) {
	const original = usePortalData(() => fetchPortalOriginal(submissionId), [submissionId]);
	const date = original.status === "ready" ? formatDate(original.data.takenAt) : "";
	return (
		<Dialog
			open
			onClose={onClose}
			title={t("parent.original.title", { date })}
			description={t("parent.original.intro")}
		>
			{original.status !== "ready" ? (
				<Panel title="" status={original.status} onRetry={original.reload} />
			) : (
				<div className="space-y-4">
					<Fields title={t("parent.original.child")} values={original.data.athlete} />
					<Fields title={t("parent.original.parent")} values={original.data.parent} />
					{original.data.activities && original.data.activities.length > 0 && (
						<section>
							<h3 className="mb-1 text-sm font-semibold text-on-surface">
								{t("parent.original.activities")}
							</h3>
							<ul className="space-y-1 text-sm">
								{original.data.activities.map((a) => (
									<li key={a.name} className="flex justify-between gap-3">
										<span>
											{a.name}
											{a.status === "WAITLISTED" && ` (${t("parent.status.WAITLISTED")})`}
										</span>
										{a.monthlyFee && (
											<span className="tabular-nums text-text-light">
												{t("parent.original.monthly", {
													price: eurosWithCents(Number(a.monthlyFee)),
												})}
											</span>
										)}
									</li>
								))}
							</ul>
						</section>
					)}
				</div>
			)}
		</Dialog>
	);
}
