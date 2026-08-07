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
				className="text-label-caps cursor-pointer text-text-muted transition hover:text-on-surface"
			>
				{backLabel}
			</button>
			{!hideNext && (
				<button
					type="button"
					onClick={onNext}
					disabled={!canProceed}
					className="cursor-pointer bg-primary px-6 py-3 font-mono text-xs font-semibold uppercase tracking-widest text-white transition hover:bg-primary-dark disabled:cursor-not-allowed disabled:opacity-40"
				>
					{nextLabel}
				</button>
			)}
		</div>
	);
}
