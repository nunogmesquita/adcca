import { t } from "@/i18n";

interface ChartCardProps {
	title: string;
	children: React.ReactNode;
	isEmpty?: boolean;
}

export function ChartCard({ title, children, isEmpty = false }: Readonly<ChartCardProps>) {
	return (
		<div className="rounded-lg border border-border bg-surface p-4">
			<h3 className="mb-3 text-sm font-semibold text-on-surface-variant">{title}</h3>
			{isEmpty ? (
				<p className="text-sm text-text-light">{t("admin.financial.noData")}</p>
			) : (
				children
			)}
		</div>
	);
}
