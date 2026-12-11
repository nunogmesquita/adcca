import { type ReactNode, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useIsPhone } from "@/hooks/useMediaQuery";
import { t } from "@/i18n";
import { Button } from "./Button";
import { Dialog, DialogFooter } from "./Dialog";

interface InfoTipProps {
	/** What the tip is about, in a few words. It is also the panel's accessible name. */
	readonly title: string;
	/** One or two sentences: what the label means or what changes when it is set. */
	readonly children: ReactNode;
	/** A worked case, shown apart. Leave it out when the sentences already say it all. */
	readonly example?: ReactNode;
	/** "onDark" draws the icon in white, for a dark band such as a team's header. */
	readonly tone?: "default" | "onDark";
}

const PANEL_WIDTH = 320;
const EDGE = 16;
const GAP = 8;

interface Placement {
	readonly left: number;
	readonly top: number;
	readonly width: number;
	readonly arrowLeft: number;
	readonly above: boolean;
}

function place(trigger: DOMRect, panelHeight: number): Placement {
	const viewport = window.innerWidth;
	const width = Math.min(PANEL_WIDTH, viewport - EDGE * 2);
	const centre = trigger.left + trigger.width / 2;
	const left = Math.min(Math.max(centre - 24, EDGE), viewport - width - EDGE);
	const fitsBelow = trigger.bottom + GAP + panelHeight <= window.innerHeight - EDGE;
	const above = !fitsBelow && trigger.top - GAP - panelHeight >= EDGE;
	const top = above ? trigger.top - GAP - panelHeight : trigger.bottom + GAP;
	return { left, top, width, arrowLeft: centre - left - 5, above };
}

function TipBody({ children, example }: Readonly<Pick<InfoTipProps, "children" | "example">>) {
	return (
		<>
			{/* Justified, with hyphenation (lang="pt"), as the tips are short paragraphs. */}
			<div className="hyphens-auto text-justify text-sm leading-[22px] text-on-surface">
				{children}
			</div>
			{example && (
				<div className="mt-3 rounded-md bg-surface-dim px-3 py-2.5 text-[13px] leading-5 text-on-surface">
					{example}
				</div>
			)}
		</>
	);
}

/**
 * A small "i" next to a label that explains what it means, for the few labels that are easy to
 * misread. Works by tap, click and keyboard: a floating panel on tablets and desktops, a sheet from
 * the bottom edge on phones. For one short sentence that always fits, use a field's `hint` instead.
 */
export function InfoTip({ title, children, example, tone = "default" }: Readonly<InfoTipProps>) {
	const [open, setOpen] = useState(false);
	const isPhone = useIsPhone();
	const panelId = useId();
	const buttonRef = useRef<HTMLButtonElement>(null);
	const panelRef = useRef<HTMLDivElement>(null);
	const [placement, setPlacement] = useState<Placement | null>(null);
	const floating = open && !isPhone;

	useLayoutEffect(() => {
		if (!floating || !buttonRef.current || !panelRef.current) return;
		setPlacement(place(buttonRef.current.getBoundingClientRect(), panelRef.current.offsetHeight));
	}, [floating]);

	useEffect(() => {
		if (!floating) return;
		function onKey(event: KeyboardEvent) {
			if (event.key === "Escape") setOpen(false);
		}
		function onPointer(event: PointerEvent) {
			const target = event.target as Node;
			if (panelRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
			setOpen(false);
		}
		// The panel is fixed to the screen, so it would drift away from its label: close it instead.
		function close() {
			setOpen(false);
		}
		document.addEventListener("keydown", onKey);
		document.addEventListener("pointerdown", onPointer);
		window.addEventListener("scroll", close, true);
		window.addEventListener("resize", close);
		return () => {
			document.removeEventListener("keydown", onKey);
			document.removeEventListener("pointerdown", onPointer);
			window.removeEventListener("scroll", close, true);
			window.removeEventListener("resize", close);
		};
	}, [floating]);

	function toggle() {
		setPlacement(null);
		setOpen((o) => !o);
	}

	return (
		<span className="relative inline-flex h-5 w-5 shrink-0 align-middle">
			<button
				ref={buttonRef}
				type="button"
				onClick={toggle}
				aria-label={t("components.infoTip.more", { name: title })}
				aria-expanded={open}
				aria-controls={floating ? panelId : undefined}
				className="group absolute -inset-3 flex cursor-pointer items-center justify-center rounded-full focus-visible:outline-none"
			>
				<span
					aria-hidden="true"
					className={`flex h-5 w-5 items-center justify-center rounded-full border-[1.5px] font-display text-[13px] font-bold leading-none transition-colors group-focus-visible:ring-2 group-focus-visible:ring-primary group-focus-visible:ring-offset-2 ${
						tone === "onDark"
							? `border-white/80 group-focus-visible:ring-offset-navy ${
									open ? "bg-white text-navy" : "text-white group-hover:bg-white/15"
								}`
							: `border-navy group-focus-visible:ring-offset-surface dark:border-on-surface dark:group-focus-visible:ring-secondary ${
									open
										? "bg-navy-fill text-on-navy-fill"
										: "text-navy group-hover:bg-surface-container-high dark:text-on-surface"
								}`
					}`}
				>
					i
				</span>
			</button>
			{floating &&
				createPortal(
					<div
						ref={panelRef}
						id={panelId}
						role="dialog"
						aria-label={title}
						style={{
							position: "fixed",
							left: placement?.left ?? 0,
							top: placement?.top ?? 0,
							width: placement?.width ?? PANEL_WIDTH,
							visibility: placement ? "visible" : "hidden",
						}}
						className="z-50 rounded-lg border border-outline bg-surface p-4 shadow-lg"
					>
						{placement && (
							<span
								aria-hidden="true"
								style={{ left: placement.arrowLeft }}
								className={`absolute h-2.5 w-2.5 rotate-45 border-outline bg-surface ${
									placement.above
										? "-bottom-[6px] border-b border-r"
										: "-top-[6px] border-l border-t"
								}`}
							/>
						)}
						<p className="mb-1 text-sm font-bold leading-5 text-on-surface">{title}</p>
						<TipBody example={example}>{children}</TipBody>
					</div>,
					document.body,
				)}
			{open && isPhone && (
				<Dialog open onClose={() => setOpen(false)} title={title}>
					<TipBody example={example}>{children}</TipBody>
					<DialogFooter>
						<Button variant="secondary" onClick={() => setOpen(false)}>
							{t("common.close")}
						</Button>
					</DialogFooter>
				</Dialog>
			)}
		</span>
	);
}
