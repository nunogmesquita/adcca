import type { ColoniasEdition } from "@/api/colonias";
import { FormStep, NavButtons } from "@/components/form";
import { EmptyState } from "@/components/ui";
import { t } from "@/i18n";
import { spotsLeft } from "@/utils/capacity";
import { formatDate } from "@/utils/dateUtils";
import { money } from "@/utils/money";

interface StepEditionSelectProps {
	editions: ColoniasEdition[];
	selectedEditionId: string | null;
	setSelectedEditionId: (v: string) => void;
	onBack: () => void;
	onNext: () => void;
}

export function StepEditionSelect({
	editions,
	selectedEditionId,
	setSelectedEditionId,
	onBack,
	onNext,
}: Readonly<StepEditionSelectProps>) {
	return (
		<FormStep title={t("colonias.stepEdition.title")} subtitle={t("colonias.stepEdition.subtitle")}>
			{editions.length === 0 && (
				<EmptyState variant="card" message={t("colonias.stepEdition.closed")} />
			)}

			<div className="space-y-3">
				{editions.map((edition) => {
					const remaining = spotsLeft(edition.maxCapacity, edition.enrollmentCount);
					// Full with no waiting list: the server refuses it, so it can't be picked.
					const unavailable = remaining === 0 && !edition.waitlistEnabled;
					return (
						<button
							key={edition.id}
							type="button"
							disabled={unavailable}
							onClick={() => setSelectedEditionId(edition.id)}
							className={`w-full border-2 p-4 text-start transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
								selectedEditionId === edition.id
									? "border-primary bg-primary/5"
									: "border-outline bg-surface hover:border-primary/50"
							}`}
						>
							<div className="font-heading text-base font-semibold text-on-surface">
								{edition.name}
							</div>
							<div className="mt-1 text-xs text-text-muted">
								{formatDate(edition.startDate)} — {formatDate(edition.endDate)}
							</div>
							<div className="mt-1 flex items-center gap-3">
								<span className="text-sm font-semibold text-on-surface">
									{money(edition.price)}
								</span>
								{remaining !== null && (
									<span
										className={`text-xs ${remaining > 0 ? "text-secondary-ink" : "text-primary"}`}
									>
										{remaining > 0
											? t("colonias.stepEdition.spotsRemaining", { count: String(remaining) })
											: t("colonias.stepEdition.full")}
									</span>
								)}
							</div>
							{edition.observations && (
								<p className="mt-2 text-xs text-text-muted italic">{edition.observations}</p>
							)}
						</button>
					);
				})}
			</div>

			<NavButtons
				onBack={onBack}
				onNext={onNext}
				canProceed={selectedEditionId !== null}
				hideNext={editions.length === 0}
			/>
		</FormStep>
	);
}
