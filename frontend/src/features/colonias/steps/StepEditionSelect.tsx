import type { ColoniasEdition } from "@/api/colonias";
import { NavButtons } from "@/components/form";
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
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">
				{t("colonias.stepEdition.title")}
			</h2>
			<p className="text-sm text-text-light">{t("colonias.stepEdition.subtitle")}</p>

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
							className={`w-full rounded-lg border-2 p-4 text-left transition cursor-pointer ${
								selectedEditionId === edition.id
									? "border-primary bg-primary/5"
									: "border-border bg-white hover:border-primary/50"
							}`}
						>
							<div className="font-heading text-base font-semibold text-gray-800">
								{edition.name}
							</div>
							<div className="mt-1 text-xs text-text-light">
								{edition.startDate} — {edition.endDate}
							</div>
							<div className="mt-1 flex items-center gap-3">
								<span className="text-sm font-semibold text-gray-800">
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
								<p className="mt-2 text-xs text-text-light italic">{edition.observations}</p>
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
		</div>
	);
}
