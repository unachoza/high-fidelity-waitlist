const CANONICAL_ORIGIN = "https://nothingtowear-waitlist.app/";
export const FRIEND_CAMPAIGN = "friend-referral";
export const SHARE_TITLE = "Nothing To Wear research";
export const SHARE_TEXT = "Have a closet full of clothes and nothing to wear? Nothing To Wear would love to hear from you.";

/** Canonical research link carrying only the (already sanitised) cohort and the friend-referral campaign. */
export function friendShareUrl(cohort: string): string {
	const params = new URLSearchParams({ cohort, campaign: FRIEND_CAMPAIGN });
	return `${CANONICAL_ORIGIN}#research?${params.toString()}`;
}

export type ShareOutcome = "shared" | "copied" | "cancelled" | "failed";

async function copyText(text: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		return false;
	}
}

export async function copySurveyLink(url: string): Promise<ShareOutcome> {
	return (await copyText(url)) ? "copied" : "failed";
}

/** Native share sheet when available, clipboard otherwise. Cancelling the sheet is not an error. */
export async function shareSurveyLink(url: string): Promise<ShareOutcome> {
	if (typeof navigator.share === "function") {
		try {
			await navigator.share({ title: SHARE_TITLE, text: SHARE_TEXT, url });
			return "shared";
		} catch (err) {
			if (err instanceof DOMException && err.name === "AbortError") return "cancelled";
			// Share sheet unavailable or blocked: fall through to the clipboard.
		}
	}
	return copySurveyLink(url);
}
