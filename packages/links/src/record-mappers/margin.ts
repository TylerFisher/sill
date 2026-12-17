import { type LinkPost, postType } from "@sill/schema";
import type { ShareRow } from "../appview.js";
import { escapeHtml, toDbDate } from "./shared.js";

/**
 * `at.margin.note` is a W3C web annotation made on Margin (margin.at). One
 * lexicon covers highlights, comments and bookmarks, told apart by
 * `motivation`. The card shows the quoted passage (the TextQuoteSelector's
 * `exact`) as a blockquote, then the note's own text:
 *   - a passage, no note → "Highlighted a passage:", then the passage
 *   - a passage and a note → "Annotated a passage:", the passage, the note
 *   - bookmarking → "Bookmarked this.", then any description
 * The card's timestamp links to the note's page on Margin. The text doesn't
 * name Margin: Semble and other apps write this lexicon too.
 */
interface NoteRecord {
	motivation?: string;
	body?: { value?: string };
	target?: { selector?: { exact?: string } };
	createdAt?: string;
}

const paragraphs = (text: string) =>
	`<p>${escapeHtml(text).replace(/\n/g, "<br />")}</p>`;

export const marginNoteToLinkPost = (
	share: ShareRow,
	base: LinkPost,
): LinkPost => {
	let record: NoteRecord = {};
	try {
		record = JSON.parse(share.record) as NoteRecord;
	} catch {
		// fall back to a bare "Noted this." line and the share eventTime
	}
	const handle = share.actorHandle || share.actorDid;
	// Margin's permalink: margin.at/{handle or did}/note/{rkey}.
	const noteUrl = `https://margin.at/${handle}/note/${share.rkey}`;

	const quote = record.target?.selector?.exact?.trim();
	const text = record.body?.value?.trim();
	const quoted = quote ? `<blockquote>${escapeHtml(quote)}</blockquote>` : "";

	let postText: string;
	if (record.motivation === "bookmarking") {
		postText = `<p>Bookmarked this.</p>${text ? paragraphs(text) : ""}`;
	} else if (quote) {
		// Say what they did, then the passage, then any comment on it.
		// The `margin-lead` class lets PostRep merge the lead-ins when one
		// person's notes share a card ("Highlighted 3 passages:").
		postText = `<p class="margin-lead">${text ? "Annotated" : "Highlighted"} a passage:</p>${quoted}${text ? paragraphs(text) : ""}`;
	} else if (text) {
		postText = paragraphs(text);
	} else {
		postText = `<p>Noted this.</p>`;
	}

	return {
		...base,
		postType: postType.enumValues[2], // "atbookmark" (non-bsky/mastodon collection)
		postUrl: noteUrl,
		postDate: toDbDate(record.createdAt) ?? base.postDate,
		postText,
		// Margin profiles are keyed by DID.
		actorUrl: `https://margin.at/profile/${share.actorDid}`,
	};
};
