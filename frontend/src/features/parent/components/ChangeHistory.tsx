import type { PortalChange } from "@/api/parentPortal";
import { EmptyState } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";

const STATUS = {
	PENDING: "parent.changes.statusPending",
	APPLIED: "parent.changes.statusApplied",
	REJECTED: "parent.changes.statusRejected",
} as const;

function fieldName(field: string): string {
	return t(`parent.fields.${field as "name"}`) || field;
}

function value(field: string, raw: string | null): string {
	if (raw === "true") return t("parent.changes.yes");
	if (raw === "false") return t("parent.changes.no");
	if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw)) return formatDate(raw);
	if (field === "relation" && raw) return t(`data.relations.${raw as "PAI"}`);
	return raw ?? "";
}

function describe(change: PortalChange): string[] {
	if (change.kind === "EMAIL_CHANGE_REQUEST") {
		const status = change.status ? ` (${t(STATUS[change.status])})` : "";
		return [`${t("parent.changes.emailRequest", { email: change.requestedEmail ?? "" })}${status}`];
	}
	return change.changes.map((c) => {
		const field = fieldName(c.field);
		if (c.field === "document") {
			const document =
				(c.to ?? c.from) === "PHOTO" ? t("parent.child.photo") : t("parent.child.ccDocument");
			return c.to === null
				? t("parent.changes.documentRemoved", { document })
				: `${field}: ${document}`;
		}
		if (c.to === null) return t("parent.changes.fieldCleared", { field });
		if (c.from === null) return t("parent.changes.fieldSet", { field, to: value(c.field, c.to) });
		return t("parent.changes.fieldChange", {
			field,
			from: value(c.field, c.from),
			to: value(c.field, c.to),
		});
	});
}

/**
 * The family's change history: what changed, when, and whether the parent or the club did it. The
 * portal says "Por si"; the admin parent page ([viewer] "club") says "Pelo encarregado".
 */
export function ChangeHistory({
	changes,
	viewer = "parent",
}: Readonly<{ changes: readonly PortalChange[]; viewer?: "parent" | "club" }>) {
	if (changes.length === 0)
		return <EmptyState variant="section" message={t("parent.changes.empty")} />;
	return (
		<ol className="divide-y divide-border">
			{changes.map((change) => (
				<li key={change.id} className="py-2.5">
					{describe(change).map((line) => (
						<p key={line} className="text-sm text-on-surface">
							{change.athleteName
								? t("parent.changes.ofChild", { name: change.athleteName, text: line })
								: line}
						</p>
					))}
					<p className="mt-0.5 text-xs text-text-light">
						{t("parent.changes.on", {
							who:
								change.actor === "ADMIN"
									? t("parent.changes.byClub")
									: viewer === "parent"
										? t("parent.changes.byYou")
										: t("parent.changes.byParent"),
							date: formatDate(change.createdAt),
						})}
					</p>
					{change.resolutionNote && (
						<p className="mt-0.5 text-xs text-text-light">{change.resolutionNote}</p>
					)}
				</li>
			))}
		</ol>
	);
}
