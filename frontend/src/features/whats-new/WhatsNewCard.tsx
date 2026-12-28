import { useLocation } from "react-router";
import { Icon, IconButton } from "@/components/ui";
import { ScarfStrip } from "@/components/ui/Scarf";
import { t } from "@/i18n";
import { useWhatsNew } from "./WhatsNewContext";

/**
 * Tells of what is new from the corner of a portal's Início, once: reading it or closing it is the
 * end of it. Only there, so it never covers a game being recorded or a form being filled in. It
 * sits under dialogs, menus and toasts, and takes no focus.
 */
export function WhatsNewCard({ home }: Readonly<{ home: string }>) {
	const { unread, open, dismiss } = useWhatsNew();
	const { pathname } = useLocation();
	const [newest, ...others] = unread;
	if (!newest || pathname.replace(/\/$/, "") !== home) return null;

	return (
		<aside
			aria-label={t("whatsNew.cardTitle")}
			data-bottom-bar
			className="fixed inset-x-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 overflow-hidden rounded-xl border border-border bg-surface shadow-xl md:inset-x-auto md:bottom-6 md:right-6 md:w-86 print:hidden"
		>
			<ScarfStrip className="!h-1.5" />
			<div className="flex items-start">
				<button
					type="button"
					onClick={open}
					className="flex min-w-0 flex-1 cursor-pointer items-start gap-3 py-3.5 pl-4 text-left"
				>
					<Icon name="campaign" size={24} className="text-secondary-ink" />
					<span className="min-w-0">
						<span className="block font-bold text-on-surface">{t("whatsNew.cardTitle")}</span>
						<span className="mt-0.5 block text-sm leading-5 text-on-surface-variant">
							{others.length > 0
								? t("whatsNew.cardMore", { title: newest.title, count: others.length })
								: newest.title}
						</span>
					</span>
				</button>
				<IconButton icon="close" size="md" label={t("whatsNew.close")} onClick={dismiss} />
			</div>
		</aside>
	);
}
