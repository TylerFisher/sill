import { describe, expect, test } from "vitest";
import type { ShareRow } from "../appview.js";
import { shareRowToLinkPost } from "./index.js";

const share = (record: object): ShareRow => ({
	url: "https://pdsls.dev/",
	actorDid: "did:plc:abc",
	actorHandle: "alice.test",
	collection: "at.margin.note",
	rkey: "3mjb2a5s7ds2o",
	atUri: "at://did:plc:abc/at.margin.note/3mjb2a5s7ds2o",
	eventTime: "2026-04-12T00:00:00Z",
	record: JSON.stringify({ $type: "at.margin.note", ...record }),
});

const target = {
	source: "https://pdsls.dev/",
	selector: { type: "TextQuoteSelector", exact: "Browse <the> data" },
};

describe("at.margin.note", () => {
	test("highlight quotes the passage and links the note", () => {
		const post = shareRowToLinkPost(
			share({
				motivation: "highlighting",
				target,
				createdAt: "2026-04-12T00:00:01Z",
			}),
			"u",
		);
		expect(post.postText).toBe(
			'<p class="margin-lead">Highlighted a passage:</p><blockquote>Browse &lt;the&gt; data</blockquote>',
		);
		expect(post.postUrl).toBe(
			"https://margin.at/alice.test/note/3mjb2a5s7ds2o",
		);
		expect(post.actorUrl).toBe("https://margin.at/profile/did:plc:abc");
	});

	test("comment shows the passage then the note", () => {
		const post = shareRowToLinkPost(
			share({
				motivation: "commenting",
				target,
				body: { value: "Nice\nidea" },
			}),
			"u",
		);
		expect(post.postText).toBe(
			'<p class="margin-lead">Annotated a passage:</p><blockquote>Browse &lt;the&gt; data</blockquote><p>Nice<br />idea</p>',
		);
	});

	test("bookmark with no description", () => {
		const post = shareRowToLinkPost(
			share({ motivation: "bookmarking", target: { source: target.source } }),
			"u",
		);
		expect(post.postText).toBe("<p>Bookmarked this.</p>");
	});
});
