/**
 * One Material Symbols name per concept, so the same thing has the same icon in every portal.
 * Use the concept (`ICONS.guardian`) rather than the raw name when the concept is listed here.
 */
export const ICONS = {
	edit: "edit",
	delete: "delete",
	/** Take something off a list without destroying it (unlink, out of a call-up). */
	remove: "close",
	close: "close",
	back: "arrow_back",
	next: "chevron_right",
	previous: "chevron_left",
	forward: "arrow_forward",
	openExternal: "open_in_new",
	add: "add",
	more: "more_vert",
	drag: "drag_indicator",
	moveUp: "keyboard_arrow_up",
	moveDown: "keyboard_arrow_down",
	visible: "visibility",
	hidden: "visibility_off",
	expand: "expand_more",
	trophy: "emoji_events",
	collapse: "expand_less",
	sortAscending: "arrow_upward",
	sortDescending: "arrow_downward",
	document: "description",
	attachment: "attach_file",
	upload: "upload",
	download: "download",
	print: "print",
	undo: "undo",
	redo: "redo",
	duplicate: "content_copy",
	/** Empty a drawing or a list at once. */
	clear: "delete_sweep",
	email: "mail",
	phone: "call",
	medicalExam: "stethoscope",
	idCard: "badge",
	photo: "photo_camera",
	guardian: "family_restroom",
	athlete: "person",
	team: "groups",
	coach: "sports",
	activities: "sports_soccer",
	home: "home",
	profile: "account_circle",
	invoices: "receipt_long",
	payments: "payments",
	calendar: "calendar_month",
	schedule: "schedule",
	recurring: "event_repeat",
	settings: "settings",
	warning: "warning",
	error: "error",
	success: "check_circle",
	check: "check",
	info: "info",
	empty: "inbox",
	favourite: "star",
	lightTheme: "light_mode",
	darkTheme: "dark_mode",
	bold: "format_bold",
	italic: "format_italic",
	underline: "format_underlined",
	alignLeft: "format_align_left",
	alignCenter: "format_align_center",
	alignRight: "format_align_right",
	justify: "format_align_justify",
	bulletList: "format_list_bulleted",
	numberedList: "format_list_numbered",
	link: "link",
	unlink: "link_off",
} as const;

interface IconProps {
	/** A Material Symbols name; prefer `ICONS.<concept>`. */
	name: string;
	/** Size in px (default 20). */
	size?: number;
	/** Solid instead of outlined, e.g. a selected tab. */
	filled?: boolean;
	/** Set only when the icon stands alone and carries meaning; otherwise it is hidden from readers. */
	label?: string;
	className?: string;
}

/**
 * The only way to draw an icon: no emoji, hand-drawn SVG or text glyphs (✕ ← ▲). Social networks'
 * logos are in SocialLogo.
 */
export function Icon({
	name,
	size = 20,
	filled = false,
	label,
	className = "",
}: Readonly<IconProps>) {
	return (
		<span
			className={`material-symbols-outlined shrink-0 select-none leading-none ${className}`}
			style={{
				fontSize: size,
				...(filled ? { fontVariationSettings: "'FILL' 1" } : {}),
			}}
			{...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
		>
			{/* A box of its own: the underline of a link stops at it, and runs under the words only. */}
			<span className="inline-block">{name}</span>
		</span>
	);
}
