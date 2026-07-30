import { Button } from "@/components/ui";
import { enrollmentTexts as t } from "../enrollment.texts";

interface HoopiDialogProps {
	onClose: () => void;
}

export function HoopiDialog({ onClose }: Readonly<HoopiDialogProps>) {
	return (
		<div className="rounded-xl border-2 border-secondary bg-orange-50 p-6">
			<h3 className="mb-3 font-heading text-lg font-semibold text-secondary">{t.hoopi.title}</h3>
			<p className="whitespace-pre-line text-sm leading-relaxed text-text">{t.hoopi.info}</p>
			<Button variant="secondary" onClick={onClose}>
				{t.hoopi.continueBtn}
			</Button>
		</div>
	);
}
