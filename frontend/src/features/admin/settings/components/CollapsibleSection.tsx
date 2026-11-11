import {
	createContext,
	type ReactNode,
	useContext,
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
} from "react";

interface CollapsibleGroupValue {
	openId: string | null;
	setOpenId: (id: string | null) => void;
}

const CollapsibleGroupContext = createContext<CollapsibleGroupValue | null>(null);

/** Sections inside a group share one open slot: opening one closes the others. */
export function CollapsibleGroup({ children }: Readonly<{ children: ReactNode }>) {
	const [openId, setOpenId] = useState<string | null>(null);
	const value = useMemo(() => ({ openId, setOpenId }), [openId]);
	return (
		<CollapsibleGroupContext.Provider value={value}>{children}</CollapsibleGroupContext.Provider>
	);
}

interface CollapsibleSectionProps {
	title: string;
	/** Only outside a group; a group starts with every section closed. */
	defaultOpen?: boolean;
	children: ReactNode;
}

export function CollapsibleSection({
	title,
	defaultOpen = false,
	children,
}: Readonly<CollapsibleSectionProps>) {
	const id = useId();
	const group = useContext(CollapsibleGroupContext);
	const [ownOpen, setOwnOpen] = useState(defaultOpen);
	const open = group ? group.openId === id : ownOpen;
	const sectionRef = useRef<HTMLElement>(null);
	const openedByClick = useRef(false);

	// A taller section above may have just closed, which would move this one out of sight.
	useEffect(() => {
		if (open && openedByClick.current) {
			sectionRef.current?.scrollIntoView?.({ block: "start" });
		}
		openedByClick.current = false;
	}, [open]);

	function toggle() {
		openedByClick.current = !open;
		if (group) group.setOpenId(open ? null : id);
		else setOwnOpen(!open);
	}

	return (
		<section
			ref={sectionRef}
			className="scroll-mt-20 rounded-xl border border-border bg-surface shadow-sm"
		>
			<h2 className="text-sm font-semibold text-on-surface-variant">
				{/* The whole row is the button, so a click anywhere on it opens or closes the section. */}
				<button
					type="button"
					onClick={toggle}
					aria-expanded={open}
					className={`flex w-full cursor-pointer items-center justify-between gap-4 rounded-xl p-6 text-left transition-colors hover:bg-surface-variant/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${open ? "rounded-b-none" : ""}`}
				>
					{title}
					<svg
						className={`h-4 w-4 shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
						fill="none"
						viewBox="0 0 24 24"
						stroke="currentColor"
						strokeWidth={2}
						aria-hidden="true"
					>
						<path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
					</svg>
				</button>
			</h2>
			{/* Stays mounted while closed: a section closed by opening another keeps its drafts. */}
			<div hidden={!open} className="px-6 pb-6">
				{children}
			</div>
		</section>
	);
}
