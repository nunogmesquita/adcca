import type { AthleteSearchResult } from "@/api/client";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";

export function AthletePicker({
	athletes,
	onSelect,
}: Readonly<{ athletes: AthleteSearchResult[]; onSelect: (id: string) => void }>) {
	if (athletes.length === 0) {
		return <p className="text-sm text-text-light">{t("enrollment.verification.noAthletes")}</p>;
	}
	return (
		<ul className="space-y-2">
			{athletes.map((a) => (
				<li key={a.id}>
					<button
						type="button"
						onClick={() => onSelect(a.id)}
						className="flex w-full items-center justify-between rounded-lg border border-border px-4 py-3 text-justify hover:bg-bg-light"
					>
						<span className="font-medium text-on-surface">{a.name}</span>
						<span className="text-sm text-text-light">{formatDate(a.birthDate)}</span>
					</button>
				</li>
			))}
		</ul>
	);
}
