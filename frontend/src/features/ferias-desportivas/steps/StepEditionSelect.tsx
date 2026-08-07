import type { FeriasDesportivasEdition, TierSelection } from "@/api/feriasDesportivas";
import { NavButtons } from "@/components/form";
import { t } from "@/i18n";

interface StepEditionSelectProps {
	editions: FeriasDesportivasEdition[];
	isAdccaAthlete: boolean;
	selectedEditionId: string | null;
	setSelectedEditionId: (v: string) => void;
	tierSelections: TierSelection[];
	setTierSelections: (v: TierSelection[]) => void;
	onBack: () => void;
	onNext: () => void;
}

export function StepEditionSelect({
	editions,
	isAdccaAthlete,
	selectedEditionId,
	setSelectedEditionId,
	tierSelections,
	setTierSelections,
	onBack,
	onNext,
}: Readonly<StepEditionSelectProps>) {
	const selectedEdition = editions.find((e) => e.id === selectedEditionId);
	const canProceed = selectedEditionId !== null && tierSelections.some((ts) => ts.quantity > 0);

	function handleTierChange(tierId: string, quantity: number) {
		setTierSelections(
			tierSelections.map((ts) => (ts.tierId === tierId ? { ...ts, quantity } : ts)),
		);
	}

	function handleEditionSelect(editionId: string) {
		setSelectedEditionId(editionId);
		const edition = editions.find((e) => e.id === editionId);
		if (edition) {
			setTierSelections(edition.tiers.map((tier) => ({ tierId: tier.id, quantity: 0 })));
		}
	}

	const totalPrice = selectedEdition
		? tierSelections.reduce((sum, ts) => {
				const tier = selectedEdition.tiers.find((tier) => tier.id === ts.tierId);
				if (!tier) return sum;
				const price = isAdccaAthlete ? tier.priceAthlete : tier.priceNonAthlete;
				return sum + price * ts.quantity;
			}, 0)
		: 0;

	return (
		<div className="space-y-5">
			<h2 className="font-heading text-2xl font-semibold text-gray-800">
				{t("ferias.stepEdition.title")}
			</h2>
			<p className="text-sm text-text-light">{t("ferias.stepEdition.subtitle")}</p>

			{editions.length === 0 && (
				<div className="rounded-lg bg-bg-light p-6 text-center text-sm text-text-light">
					{t("ferias.stepEdition.closed")}
				</div>
			)}

			<div className="space-y-3">
				{editions.map((edition) => (
					<button
						key={edition.id}
						type="button"
						onClick={() => handleEditionSelect(edition.id)}
						className={`w-full rounded-lg border-2 p-4 text-left transition cursor-pointer ${
							selectedEditionId === edition.id
								? "border-primary bg-primary/5"
								: "border-border bg-white hover:border-primary/50"
						}`}
					>
						<div className="font-heading text-base font-semibold text-gray-800">{edition.name}</div>
						<div className="mt-1 text-xs text-text-light">
							{edition.startDate} — {edition.endDate}
						</div>
						{edition.maxCapacity && (
							<div className="mt-1 text-xs text-secondary">
								{t("ferias.stepEdition.spotsRemaining", {
									count: edition.maxCapacity - edition.enrollmentCount,
								})}
							</div>
						)}
					</button>
				))}
			</div>

			{selectedEdition && (
				<div className="mt-4 space-y-3 rounded-lg border border-border p-4">
					<h3 className="text-sm font-semibold text-gray-700">
						{t("ferias.stepEdition.availablePeriods")}
					</h3>
					{selectedEdition.tiers.map((tier) => {
						const price = isAdccaAthlete ? tier.priceAthlete : tier.priceNonAthlete;
						const selection = tierSelections.find((ts) => ts.tierId === tier.id);
						return (
							<div key={tier.id} className="flex items-center justify-between">
								<div>
									<span className="text-sm text-gray-800">{tier.label}</span>
									<span className="ml-2 text-xs text-text-light">{price.toFixed(2)} EUR</span>
								</div>
								<input
									type="number"
									min={0}
									max={10}
									value={selection?.quantity ?? 0}
									onChange={(e) => handleTierChange(tier.id, Math.max(0, Number(e.target.value)))}
									className="w-16 rounded border border-border px-2 py-1 text-center text-sm"
								/>
							</div>
						);
					})}
					{totalPrice > 0 && (
						<div className="border-t border-border pt-3 text-right text-sm font-semibold text-gray-800">
							{t("common.total")}: {totalPrice.toFixed(2)} EUR
						</div>
					)}
				</div>
			)}

			<NavButtons
				onBack={onBack}
				onNext={onNext}
				canProceed={canProceed}
				hideNext={editions.length === 0}
			/>
		</div>
	);
}
