const SPORT_ICONS: Record<string, string> = {
	Futsal: "sports_soccer",
	Voleibol: "sports_volleyball",
	Xadrez: "chess",
	Patinagem: "ice_skating",
	Ginástica: "gymnastics",
	Ténis: "sports_tennis",
	"Dança Criativa": "music_note",
	Karaté: "sports_martial_arts",
	"Adaptação ao Meio Aquático": "pool",
};

/** Material Symbols name for a sport, with a trophy for any the club adds later. */
export function sportIcon(sport: string): string {
	return SPORT_ICONS[sport] ?? "emoji_events";
}
