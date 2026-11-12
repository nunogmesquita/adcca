import { useRef, useState } from "react";
import { BackButton, Button } from "@/components/ui";
import { ICONS, Icon } from "@/components/ui/Icon";
import { t } from "@/i18n";
import { useFormStep } from "./FormStepContext";

interface NavButtonsProps {
	onBack: () => void;
	onNext: () => void;
	/** Whether the step is complete. "Continuar" stays clickable either way. */
	canProceed: boolean;
	/** What to say above the button when "Continuar" is pressed on an incomplete step; the default says fields are missing. */
	incompleteMessage?: string;
	backLabel?: string;
	nextLabel?: string;
	hideNext?: boolean;
	/** While submitting: both buttons wait and Continue shows loadingText. */
	loading?: boolean;
	loadingText?: string;
}

const FIRST_PROBLEM =
	'[aria-invalid="true"], input:invalid, select:invalid, textarea:invalid, [data-required-missing="true"]';

/**
 * Back / Continue for a form step. Pressing Continue on an incomplete step doesn't silently do
 * nothing: it shows what's missing next to each field (inside a FormStep), says so above the
 * button, and moves focus to the first field that needs attention.
 */
export function NavButtons({
	onBack,
	onNext,
	canProceed,
	incompleteMessage = t("components.formField.stepIncomplete"),
	backLabel = t("common.back"),
	nextLabel = t("common.continue"),
	hideNext = false,
	loading = false,
	loadingText,
}: Readonly<NavButtonsProps>) {
	const step = useFormStep();
	const [triedLocally, setTriedLocally] = useState(false);
	const ref = useRef<HTMLDivElement>(null);
	const tried = step?.showErrors ?? triedLocally;

	function handleNext() {
		if (canProceed) {
			onNext();
			return;
		}
		step?.markAttempted();
		setTriedLocally(true);
		// After the errors render, take the visitor to the first field that needs attention.
		requestAnimationFrame(() => {
			const root = ref.current?.closest("[data-form-step]") ?? ref.current?.parentElement;
			const target = root?.querySelector<HTMLElement>(FIRST_PROBLEM);
			if (target) {
				target.scrollIntoView({ block: "center" });
				target.focus({ preventScroll: true });
			}
		});
	}

	return (
		<div
			ref={ref}
			className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-3 border-t border-outline bg-surface-dim/95 px-4 py-4 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:pt-6 sm:backdrop-blur-none"
		>
			{tried && !canProceed && (
				<p role="alert" className="text-body-sm text-status-danger-text">
					{incompleteMessage}
				</p>
			)}
			<div className="flex items-center justify-between gap-4">
				<BackButton onClick={onBack} disabled={loading} label={backLabel} />
				{!hideNext && (
					<Button
						onClick={handleNext}
						size="lg"
						data-complete={canProceed}
						loading={loading}
						loadingText={loadingText}
					>
						{nextLabel}
						{nextLabel === t("common.continue") && <Icon name={ICONS.forward} size={20} />}
					</Button>
				)}
			</div>
		</div>
	);
}
