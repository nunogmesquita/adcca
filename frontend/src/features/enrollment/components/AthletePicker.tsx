import type { AthleteSearchResult } from "@/api/client";
import { clearParentVerificationToken } from "@/api/parentVerification";
import { Badge, Button } from "@/components/ui";
import { t } from "@/i18n";
import { formatDate } from "@/utils/dateUtils";
import { genderKey } from "@/utils/genderKey";

/** The parent's athletes that are not archived: the only ones that can order kit or join camps. */
export function activeAthletes(athletes: AthleteSearchResult[]): AthleteSearchResult[] {
	return athletes.filter((a) => !a.archived);
}

/**
 * The verified parent's athletes to pick from. Archived ones (only listed for renewal, which brings
 * them back) are tagged. The page around it owns the way back, so a screen only ever has one.
 * "Usar outro email" forgets the verification, for a parent on a shared computer.
 */
export function AthletePicker({
	athletes,
	onSelect,
	onChangeEmail,
}: Readonly<{
	athletes: AthleteSearchResult[];
	onSelect: (athlete: AthleteSearchResult) => void;
	onChangeEmail: () => void;
}>) {
	function handleChangeEmail() {
		clearParentVerificationToken();
		onChangeEmail();
	}

	return (
		<div className="space-y-3">
			{athletes.length === 0 ? (
				<p className="text-sm text-text-light">{t("enrollment.verification.noAthletes")}</p>
			) : (
				<ul className="space-y-2">
					{athletes.map((a) => (
						<li key={a.id}>
							<button
								type="button"
								onClick={() => onSelect(a)}
								className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3 text-start transition hover:bg-bg-light"
							>
								<span className="font-medium text-on-surface">
									{a.name}
									{a.archived && (
										<Badge variant="gray" className="ml-2">
											{t(`gendered.${genderKey(a.gender)}.inactive`)}
										</Badge>
									)}
								</span>
								<span className="text-sm text-text-light">{formatDate(a.birthDate)}</span>
							</button>
						</li>
					))}
				</ul>
			)}
			<Button variant="ghost" size="sm" onClick={handleChangeEmail} className="-ml-3">
				{t("enrollment.verification.changeEmail")}
			</Button>
		</div>
	);
}
