import type { ColoniasEdition } from "@/api/colonias";
import { FormStep, NavButtons } from "@/components/form";
import { EmptyState } from "@/components/ui";
import { t } from "@/i18n";
import { spotsLeft } from "@/utils/capacity";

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
					return (
						<button
							key={edition.id}
							type="button"
							onClick={() => setSelectedEditionId(edition.id)}
							className={`w-full border-2 p-4 text-justify transition cursor-pointer ${
								selectedEditionId === edition.id
									? "border-primary bg-primary/5"
									: "border-outline bg-surface hover:border-primary/50"
							}`}
						>
							<div className="font-heading text-base font-semibold text-on-surface">
								{edition.name}
							</div>
							<div className="mt-1 text-xs text-text-muted">
								{edition.startDate} — {edition.endDate}
							</div>
							<div className="mt-1 flex items-center gap-3">
								<span className="text-sm font-semibold text-on-surface">
									{t("common.currency.eur", { amount: edition.price.toFixed(2) })}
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
