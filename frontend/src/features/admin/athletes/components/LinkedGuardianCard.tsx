import type { ParentSearchResult } from "@/api/parents";
import { ICONS, Icon } from "@/components/ui";
import { relationLabel } from "@/data/constants";
import { t } from "@/i18n";

/** The guardian on file picked for a new athlete, to tell them apart from a namesake. */
export function LinkedGuardianCard({ guardian }: Readonly<{ guardian: ParentSearchResult }>) {
	const athletes = guardian.athleteNames.join(", ");
	return (
		<div className="rounded-lg border border-border bg-bg-light p-4">
			<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
				<Detail label={t("admin.shared.fieldLabels.name")} value={guardian.name} />
				<Detail label={t("admin.shared.fieldLabels.email")} value={guardian.email} />
				{guardian.phone && (
					<Detail label={t("admin.shared.fieldLabels.phone")} value={guardian.phone} />
				)}
				<Detail
					label={t("admin.shared.fieldLabels.relation")}
					value={relationLabel(guardian.relation)}
				/>
				{athletes && (
					<Detail label={t("common.panel.athletes")} value={athletes} className="sm:col-span-2" />
				)}
			</div>
			<a
				href={`/admin/encarregados-educacao/${guardian.id}`}
				target="_blank"
				rel="noopener noreferrer"
				className="mt-3 inline-block text-xs text-primary hover:underline"
			>
				{t("admin.athletes.form.viewParentDetail")}
				<Icon name={ICONS.openExternal} size={14} className="ml-1 align-middle" />
			</a>
		</div>
	);
}

function Detail({
	label,
	value,
	className,
}: Readonly<{ label: string; value: string; className?: string }>) {
	return (
		<div className={className}>
			<span className="text-text-light">{label}:</span> <span className="font-medium">{value}</span>
		</div>
	);
}
