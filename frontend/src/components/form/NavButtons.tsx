import { t } from "@/i18n";

interface NavButtonsProps {
	onBack: () => void;
	onNext: () => void;
	canProceed: boolean;
	backLabel?: string;
	nextLabel?: string;
	hideNext?: boolean;
}

export function NavButtons({
	onBack,
	onNext,
	canProceed,
	backLabel = t("common.back"),
	nextLabel = t("common.continue"),
	hideNext = false,
}: Readonly<NavButtonsProps>) {
	return (
		<div className="flex items-center justify-between pt-6">
			<button
				type="button"
				onClick={onBack}
				className="text-sm font-medium text-text-light hover:text-text cursor-pointer"
			>
				{backLabel}
			</button>
			{!hideNext && (
				<button
					type="button"
					onClick={onNext}
					disabled={!canProceed}
					className="rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 cursor-pointer"
				>
					{nextLabel}
				</button>
			)}
		</div>
	);
}
