import type { MostRecentLinkPosts } from "@sill/schema";
import { renderToString } from "react-dom/server";
import { digestOutro, intro, linkPlug } from "../utils/digestText.js";
import { truncateDescription } from "../utils/misc.js";
import { isReviewCard, workTypeYearLine } from "../utils/popfeed.js";

interface RSSLinksProps {
	links: MostRecentLinkPosts[];
	name: string | null;
	digestUrl: string;
	subscribed: string;
}

const RSSLinks = ({ links, name, digestUrl, subscribed }: RSSLinksProps) => {
	const today = new Intl.DateTimeFormat("en-US", {
		weekday: "long",
		year: "numeric",
		month: "long",
		day: "numeric",
	}).format(new Date());

	if (links.length === 0) {
		return `
			<article>
				<h1>Oops, no links!</h1>
				<p>
					It looks like Sill doesn't have any links for you. This is likely
					because Sill got out of sync with your Bluesky and/or Mastodon
					accounts. To address this, 
					<a href="https://sill.social/settings?tab=connect">log back into Sill</a>.
					You may be redirected to Bluesky or Mastodon to reauthorize Sill.
				</p>
				<p>
					If this doesn't work for you, please email 
					<a href="mailto:tyler@sill.social">tyler@sill.social</a>.
				</p>
				<p>${digestOutro("https://sill.social/digest?tab=settings")}</p>
			</article>
		`;
	}

	// Drop a Sill+ promo after the middle link for non-subscribers. Skip short
	// digests where there is no real "middle".
	const promoIndex = links.length >= 4 ? Math.floor(links.length / 2) - 1 : -1;
	const promoHtml =
		subscribed !== "plus"
			? `
			<br />
			<div style="text-align: center;">
				<h3 style="color: #9E6C00;">Want Sill on your phone?</h3>
				<p>Sill+ members get access to the private iOS beta. Subscribe to support Sill and try it first.</p>
				<p><a href="https://sill.social/settings/subscription" style="color: #9E6C00;">Subscribe to Sill+</a></p>
			</div>
			<br />
			<hr />
		`
			: "";

	const linksHtml = links
		.map((linkPost, i) => {
			const link = linkPost.link;
			if (!link?.url) return "";

			const promo = i === promoIndex ? promoHtml : "";

			let authors = link.authors?.join(", ");

			if (link.authors && link.authors.length === 2) {
				authors = `${link.authors[0]} and ${link.authors[1]}`;
			}

			const urlHost = new URL(link.url).host;
			const displayHost = link.siteName || urlHost;

			const displayTitle = link.title.endsWith(".pdf")
				? `PDF from ${displayHost}`
				: link.title;

			const others = linkPost.story ? (linkPost.storyLinks ?? []) : [];
			const storyHtml = others.length
				? `
				<p><strong><a href="https://sill.social/links/stories/${linkPost.story?.id}">${others.length} more ${others.length === 1 ? "article" : "articles"} on this story from people you follow</a></strong></p>
				<ul>${others
					.map(
						({ link: o }) =>
							`<li><span style="font-size: 12px; color: #999;">${o.siteName || new URL(o.url).host}</span><br /><a href="${o.giftUrl || o.url}">${o.title || o.url}</a></li>`,
					)
					.join("")}</ul>`
				: "";

			const sharedBy = `<p style="font-size: 12px; color: #999;">Shared by ${linkPost.uniqueActorsCount} ${linkPost.uniqueActorsCount === 1 ? "person" : "people"}</p>`;

			// Popfeed review: vertical poster beside "{credit} / {title} / {type} • {year}".
			if (isReviewCard(link)) {
				const typeYear = workTypeYearLine(link.workType, link.publishedDate);
				return `
			<div style="margin-bottom: 24px; padding-bottom: 16px; border-bottom: 1px solid #eee;">
				<table><tbody><tr>
					${link.imageUrl ? `<td style="width: 100px; vertical-align: top;"><a href="${link.url}"><img src="${link.imageUrl}" alt="" style="width: 100px; display: block; border-radius: 6px;" /></a></td>` : ""}
					<td style="vertical-align: top; padding-left: 12px;">
						${authors ? `<p style="margin: 0; font-size: 12px; color: #999;">${authors}</p>` : ""}
						<h2 style="margin: 2px 0;"><a href="${link.url}">${displayTitle}</a></h2>
						${typeYear ? `<p style="margin: 0; font-size: 12px; color: #999;">${typeYear}</p>` : ""}
					</td>
				</tr></tbody></table>
				${sharedBy}
				<hr />
			</div>
		${promo}`;
			}

			return `
			<div style="margin-bottom: 24px; padding-bottom: 16px; border-bottom: 1px solid #eee;">
       <h5 style="color: #999;">${displayHost}</h5>
				<h2><a href="${link.url}">${displayTitle}</a></h2>
				${link.description ? `<p style="color: #666;">${truncateDescription(link.description)}</p>` : ""}
        ${authors ? `<p style="font-size: 12px; color: #999;">by ${authors}</p>` : ""}
				${storyHtml}
				${sharedBy}
        <hr />
			</div>
		${promo}`;
		})
		.join("");

	return `
		<article>
			<h1>${today}</h1>
			<p>${intro(name)}</p>
			${
				subscribed === "trial"
					? `
				<p>
					You are on a free trial of Sill+. 
					<a href="https://sill.social/settings/subscription">Subscribe now</a> 
					to maintain access.
				</p>
			`
					: ""
			}
			<p>${renderToString(linkPlug(digestUrl))}</p>
			<hr />
			${linksHtml}
			<p><a href="https://sill.social/links">See all links on Sill</a></p>
			<p>${renderToString(digestOutro("https://sill.social/digest?tab=settings"))}</p>
		</article>
	`;
};

export default RSSLinks;
