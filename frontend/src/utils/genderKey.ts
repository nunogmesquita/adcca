/** Picks the wording under "gendered": "M", "F", or "X" while the gender is not known. */
export function genderKey(gender: string | null | undefined): "M" | "F" | "X" {
	return gender === "M" || gender === "F" ? gender : "X";
}
