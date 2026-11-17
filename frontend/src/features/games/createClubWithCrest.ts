import {
	createClub,
	type OpponentClub,
	type OpponentClubInput,
	uploadCrest,
} from "@/api/opponentClubs";
import { t } from "@/i18n";

/**
 * Creates the club, then sends its crest. The club stays created if the crest fails, so the
 * caller says so instead of letting a retry create the club twice.
 */
export async function createClubWithCrest(
	input: OpponentClubInput,
	crest: File | null,
): Promise<{ club: OpponentClub; crestError: string | null }> {
	const club = await createClub(input);
	if (!crest) return { club, crestError: null };
	try {
		return { club: await uploadCrest(club.id, crest), crestError: null };
	} catch {
		return { club, crestError: t("games.club.crestFailed", { name: club.name }) };
	}
}
