import { Button } from "@/components/ui";
import { t } from "@/i18n";

interface HoopiDialogProps {
	onClose: () => void;
}

export function HoopiDialog({ onClose }: Readonly<HoopiDialogProps>) {
	return (
		<div className="rounded-xl border-2 border-secondary bg-orange-50 p-6">
			<h3 className="mb-3 font-heading text-lg font-semibold text-secondary-ink">
				{t("enrollment.hoopi.title")}
			</h3>
			<p className="whitespace-pre-line text-sm leading-relaxed text-text text-justify">
				{t("enrollment.hoopi.info")}
			</p>
			<Button variant="secondary" onClick={onClose}>
				{t("enrollment.hoopi.continueBtn")}
			</Button>
		</div>
	);
}
