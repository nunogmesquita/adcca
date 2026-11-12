import { useCallback, useEffect, useRef, useState } from "react";
import { type LetterDraft, previewLetterPdf } from "@/api/letters";
import { Alert, Button } from "@/components/ui";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { t } from "@/i18n";

/** How long typing must pause before the preview is drawn again. */
export const PREVIEW_DELAY_MS = 1000;

interface PdfPreviewProps {
	/** The form as it stands; the server renders it without saving. */
	draft: LetterDraft;
}

/**
 * The real PDF beside the form, rebuilt a second after typing stops and on "Atualizar". On a phone,
 * where a PDF in a frame is unusable, a button opens it instead.
 */
export function PdfPreview({ draft }: Readonly<PdfPreviewProps>) {
	const isPhone = useIsPhone();
	const [url, setUrl] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState(false);
	const controller = useRef<AbortController | null>(null);
	const draftJson = JSON.stringify(draft);

	const render = useCallback(async (json: string) => {
		controller.current?.abort();
		const current = new AbortController();
		controller.current = current;
		setLoading(true);
		setError(false);
		try {
			const blob = await previewLetterPdf(JSON.parse(json) as LetterDraft, current.signal);
			if (current.signal.aborted) return;
			setUrl((old) => {
				if (old) URL.revokeObjectURL(old);
				return URL.createObjectURL(blob);
			});
		} catch {
			if (!current.signal.aborted) setError(true);
		} finally {
			if (!current.signal.aborted) setLoading(false);
		}
	}, []);

	useEffect(() => {
		if (isPhone) return;
		const timer = setTimeout(() => void render(draftJson), PREVIEW_DELAY_MS);
		return () => clearTimeout(timer);
	}, [draftJson, isPhone, render]);

	useEffect(
		() => () => {
			controller.current?.abort();
			setUrl((old) => {
				if (old) URL.revokeObjectURL(old);
				return null;
			});
		},
		[],
	);

	async function openOnPhone() {
		// Opened before the request, so the browser treats it as a user action and lets it through.
		const tab = window.open("", "_blank");
		try {
			const blob = await previewLetterPdf(draft);
			if (tab) tab.location.href = URL.createObjectURL(blob);
		} catch {
			tab?.close();
			setError(true);
		}
	}

	if (isPhone) {
		return (
			<div className="space-y-2">
				<Button variant="secondary" className="w-full" onClick={openOnPhone}>
					{t("admin.letters.preview.open")}
				</Button>
				{error && <Alert>{t("admin.letters.preview.error")}</Alert>}
			</div>
		);
	}

	return (
		<section
			aria-label={t("admin.letters.preview.title")}
			className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4"
		>
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div>
					<h2 className="text-sm font-semibold text-on-surface">
						{t("admin.letters.preview.title")}
					</h2>
					<p className="text-xs text-text-light" aria-live="polite">
						{loading ? t("admin.letters.preview.loading") : " "}
					</p>
				</div>
				<Button
					variant="secondary"
					size="sm"
					onClick={() => void render(draftJson)}
					loading={loading}
				>
					{t("admin.letters.preview.refresh")}
				</Button>
			</div>
			{error && <Alert>{t("admin.letters.preview.error")}</Alert>}
			<div className="aspect-[210/297] w-full overflow-hidden rounded-md bg-surface-container-highest">
				{url && (
					<iframe
						title={t("admin.letters.preview.frameTitle")}
						// Page fitted to the width, without the viewer's thumbnail panel.
						src={`${url}#navpanes=0&view=FitH`}
						className="h-full w-full"
					/>
				)}
			</div>
		</section>
	);
}
