export type ModalidadeKey = "futsal" | "volleyball" | "chess" | "dance" | "gymnastics" | "swimming";

export interface Modalidade {
	readonly key: ModalidadeKey;
	/** Leave out when there is no photo of the sport yet. */
	readonly image?: string;
	readonly icon: string;
}

/** The club's sports, in the order they are presented; copy lives in pt.pages.modalidades[key]. */
export const MODALIDADES: readonly Modalidade[] = [
	{ key: "futsal", image: "/images/futsal/futsal6.jpeg", icon: "sports_soccer" },
	{ key: "volleyball", image: "/images/voleibol/voleibol6.jpg", icon: "sports_volleyball" },
	{ key: "dance", icon: "music_note" },
	{ key: "chess", image: "/images/xadrez/xadrez1.jpg", icon: "chess" },
	{ key: "gymnastics", image: "/images/ginastica/ginastica1.jpeg", icon: "sports_gymnastics" },
	{ key: "swimming", icon: "pool" },
];
