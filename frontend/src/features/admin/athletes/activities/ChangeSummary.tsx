import { Fragment, type ReactNode } from "react";
import { t } from "@/i18n";

export interface SummaryRow {
	label: string;
	value: ReactNode;
}

/** "O que muda": what a change does, one thing per row, read before confirming it. */
export function ChangeSummary({ rows }: Readonly<{ rows: readonly SummaryRow[] }>) {
	return (
		<section
			aria-label={t("admin.athletes.activities.changes.title")}
			className="rounded-lg bg-surface-dim px-4 py-3.5 text-sm"
		>
			<h3 className="mb-2 font-semibold text-on-surface">
				{t("admin.athletes.activities.changes.title")}
			</h3>
			<dl className="grid grid-cols-[7rem_minmax(0,1fr)] gap-x-3 gap-y-1.5">
				{rows.map(({ label, value }) => (
					<Fragment key={label}>
						<dt className="text-text-light">{label}</dt>
						<dd className="text-on-surface">{value}</dd>
					</Fragment>
				))}
			</dl>
		</section>
	);
}

/** Several facts under one label, each on its own line. */
export function Lines({ items }: Readonly<{ items: readonly string[] }>) {
	return items.map((item) => (
		<span key={item} className="block">
			{item}
		</span>
	));
}
