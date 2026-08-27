import { t } from "@/i18n";

interface PlaceholderPageProps {
	title: string;
}

export function PlaceholderPage({ title }: Readonly<PlaceholderPageProps>) {
	return (
		<div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center">
			<h2 className="text-lg font-semibold text-on-surface">{title}</h2>
			<p className="mt-2 text-sm text-text-light">{t("coach.placeholder.message")}</p>
		</div>
	);
}
