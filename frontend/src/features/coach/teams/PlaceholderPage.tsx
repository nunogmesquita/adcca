import { t } from "@/i18n";

interface PlaceholderPageProps {
	title: string;
}

export function PlaceholderPage({ title }: Readonly<PlaceholderPageProps>) {
	return (
		<div className="rounded-xl border border-dashed border-border bg-white p-8 text-center">
			<h2 className="text-lg font-semibold text-gray-800">{title}</h2>
			<p className="mt-2 text-sm text-text-light">{t("coach.placeholder.message")}</p>
		</div>
	);
}
