import { Link } from "react-router";
import { fetchPortalCampOptions, fetchPortalCamps } from "@/api/parentPortal";
import { Badge, buttonClasses, EmptyState, PageHeader, Panel } from "@/components/ui";
import { EnrollmentStatusBadge } from "@/features/admin/shared/EnrollmentStatusBadge";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { money } from "@/utils/money";
import { usePortalData } from "../hooks/usePortalData";

/** Férias e Colónias: every holiday-camp booking of the family, including children not in the club. */
export function ParentCampsPage() {
	const camps = usePortalData(fetchPortalCamps, []);
	const options = usePortalData(fetchPortalCampOptions, []);
	const signUp = options.status === "ready" ? options.data : null;
	return (
		<div className="max-w-2xl space-y-4">
			<PageHeader title={t("parent.camps.title")} />
			{camps.status !== "ready" ? (
				<Panel title={t("parent.camps.title")} status={camps.status} onRetry={camps.reload} />
			) : camps.data.length === 0 ? (
				<EmptyState message={t("parent.camps.empty")} variant="card" />
			) : (
				<ul className="divide-y divide-border rounded-xl border border-border bg-surface">
					{camps.data.map((camp) => (
						<li key={camp.id} className="flex items-start gap-3 px-4 py-3">
							<span className="min-w-0 flex-1">
								<span className="block text-sm font-medium text-on-surface">
									{t(`parent.camps.${camp.kind}`)}, {camp.edition}
								</span>
								<span className="block text-xs text-text-light">
									{camp.childName}.{" "}
									{t("parent.camps.dates", {
										from: formatDate(camp.startDate),
										to: formatDate(camp.endDate),
									})}
								</span>
							</span>
							<span className="flex flex-col items-end gap-1">
								{camp.waitlisted ? (
									<Badge variant="amber">{t("parent.camps.waitlisted")}</Badge>
								) : (
									<EnrollmentStatusBadge status={camp.status} />
								)}
								<span className="text-sm font-semibold tabular-nums">{money(camp.amount)}</span>
							</span>
						</li>
					))}
				</ul>
			)}
			{(signUp?.feriasDesportivas || signUp?.colonias) && (
				<div className="flex flex-wrap gap-2">
					{signUp.feriasDesportivas && (
						<Link to="/inscricoes/ferias-desportivas" className={buttonClasses("outline", "md")}>
							{t("parent.camps.signUpFerias")}
						</Link>
					)}
					{signUp.colonias && (
						<Link to="/inscricoes/colonias" className={buttonClasses("outline", "md")}>
							{t("parent.camps.signUpColonias")}
						</Link>
					)}
				</div>
			)}
		</div>
	);
}
