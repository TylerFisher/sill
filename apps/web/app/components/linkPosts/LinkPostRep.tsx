import * as Collapsible from "@radix-ui/react-collapsible";
import { Box, Card, Flex, Link, Spinner, Text } from "@radix-ui/themes";
import type { MostRecentLinkPosts, bookmark } from "@sill/schema";
import type { SubscriptionStatus } from "@sill/schema";
import groupBy from "object.groupby";
import { useEffect, useRef, useState } from "react";
import { useFetcher, useSearchParams } from "react-router";
import LinkRep from "~/components/linkPosts/LinkRep";
import PostRep from "~/components/linkPosts/PostRep";
import { ROLLUP_COLLECTIONS } from "./BookmarkRollup";
import SharedByBug from "./SharedByBug";
import StoryStrip, { MoreCoverage, SharedArticle } from "./StoryStrip";
export interface LinkPostRepProps {
	linkPost: MostRecentLinkPosts;
	instance: string | undefined;
	bsky: string | undefined;
	layout: "dense" | "default";
	autoExpand?: boolean;
	bookmarks: (typeof bookmark.$inferSelect)[];
	subscribed: SubscriptionStatus;
	/**
	 * Time-window param (e.g. "14d") to use when hydrating posts on a page whose
	 * default window differs from the shared hydration route's 24h default — so
	 * the expanded shares match the window the card's count was computed over.
	 * Only applied when the URL has no explicit `time`.
	 */
	hydrationDefaultTime?: string;
}

function normalizeActorName(name: string | null): string | null {
	if (!name) return null;
	return name.toLowerCase().replace(/\s*\(.*?\)\s*/g, "");
}

function normalizeActorHandle(
	postType: "mastodon" | "bluesky" | "atbookmark",
	handle: string | null,
): string | null {
	if (!handle) return null;

	if (postType === "mastodon") {
		const match = handle.match(/^@?([^@]+)(?:@|$)/);
		return match ? match[1].toLowerCase() : null;
	}
	return handle.replace(".bsky.social", "").replace("@", "").toLowerCase();
}

export function getUniqueAvatarUrls(
	posts: MostRecentLinkPosts["posts"],
): string[] {
	const actorMap = new Map<string, { avatarUrl: string }>();
	if (!posts) return [];
	for (const post of posts) {
		// If there's a repost actor, use that; otherwise use the original actor
		const actor = post.repostActorHandle
			? {
					name: post.repostActorName,
					handle: post.repostActorHandle,
					avatarUrl: post.repostActorAvatarUrl,
				}
			: {
					name: post.actorName,
					handle: post.actorHandle,
					avatarUrl: post.actorAvatarUrl,
				};

		const normalizedName = normalizeActorName(actor.name);
		const normalizedHandle = normalizeActorHandle(post.postType, actor.handle);
		const identifier = `${normalizedName}|${normalizedHandle}`;

		if (identifier && actor.avatarUrl) {
			const existing = Array.from(actorMap.keys()).find(
				(key) =>
					key.split("|")[0] === normalizedName ||
					key.split("|")[1] === normalizedHandle,
			);
			if (!existing) {
				actorMap.set(identifier, {
					avatarUrl: actor.avatarUrl,
				});
			}
		}
	}

	return Array.from(actorMap.values())
		.map((entry) => entry.avatarUrl)
		.filter((url): url is string => url != null);
}

interface WrapperComponentProps extends React.PropsWithChildren {
	layout: "default" | "dense";
}

const WrapperComponent = ({ layout, children }: WrapperComponentProps) => {
	if (layout === "dense") {
		return (
			<Card
				style={{
					overflow: "visible", // allow sticky
				}}
			>
				{children}
			</Card>
		);
	}
	return <Box>{children}</Box>;
};

type StoryLink = NonNullable<MostRecentLinkPosts["link"]>;

const LinkPostRep = ({
	linkPost,
	instance,
	bsky,
	layout,
	autoExpand = false,
	bookmarks = [],
	subscribed,
	hydrationDefaultTime,
}: LinkPostRepProps) => {
	if (!linkPost) return null;
	if (!linkPost.link) return null;
	// Hydrate by the AppView's original URL (sourceUrl), not the display URL —
	// they differ when a URL was rewritten for display (e.g. a Popfeed work URN
	// shown as a popfeed.social page). Falls back to `url` for everything else.
	const linkUrl = linkPost.link.sourceUrl ?? linkPost.link.url;
	const [open, setOpen] = useState(autoExpand);
	// Posts arrive with the row (DB/list feeds, eager) or are hydrated on demand
	// when the card is expanded (AppView feeds, `requested` guards one load).
	// The parent keys cards by the loader run, so this state remounts fresh on
	// every filter change — a URL shared by two feeds won't keep stale posts.
	const [posts, setPosts] = useState<MostRecentLinkPosts["posts"]>(
		linkPost.posts ?? [],
	);
	const requested = useRef(false);
	const containerRef = useRef<HTMLDivElement>(null);
	const [visible, setVisible] = useState(false);
	const fetcher = useFetcher<{ posts: MostRecentLinkPosts["posts"] }>();
	const [searchParams] = useSearchParams();

	const needsHydration = (posts?.length ?? 0) === 0;

	// Mark the card visible once it scrolls near the viewport, so we can warm its
	// posts in the background ahead of a click. Runs post-mount (after load).
	useEffect(() => {
		const el = containerRef.current;
		if (!el || visible || !needsHydration) return;
		const observer = new IntersectionObserver(
			(entries) => {
				if (entries[0]?.isIntersecting) {
					setVisible(true);
					observer.disconnect();
				}
			},
			{ rootMargin: "300px" },
		);
		observer.observe(el);
		return () => observer.disconnect();
	}, [visible, needsHydration]);

	// Hydrate posts once, on expand or when prefetched into view.
	useEffect(() => {
		if (!(open || visible) || !needsHydration || requested.current) return;
		requested.current = true;
		const params = new URLSearchParams(searchParams);
		params.set("url", linkUrl);
		// Story cards count sharers across every link, so load all their posts.
		for (const s of linkPost.storyLinks ?? []) {
			params.append("storyUrl", s.link.sourceUrl ?? s.link.url);
		}
		// When the page's default window differs from the hydration route's 24h
		// default (the discovery pages count over 14d), pin it so the expanded
		// shares match the card's count. Only when no explicit `time` is set.
		if (!params.has("time") && hydrationDefaultTime) {
			params.set("time", hydrationDefaultTime);
		}
		fetcher.load(`/resources/link-posts?${params.toString()}`);
	}, [
		open,
		visible,
		needsHydration,
		fetcher,
		linkUrl,
		linkPost.storyLinks,
		searchParams,
		hydrationDefaultTime,
	]);

	useEffect(() => {
		if (fetcher.data?.posts) setPosts(fetcher.data.posts);
	}, [fetcher.data]);

	// Group by post permalink, except bookmark-style collections (Semble / the
	// community lexicon), which roll up all of a link's bookmarkers into one card
	// keyed by collection so they render as "{A}, {B}, and {C} bookmarked this …",
	// and Margin notes, which group per person so one card holds all of their
	// highlights and comments on the link.
	const groupedPosts = groupBy(posts ?? [], (l) =>
		ROLLUP_COLLECTIONS.has(l.collection ?? "")
			? `rollup:${l.collection}`
			: l.collection === "at.margin.note"
				? `margin:${l.actorUrl}`
				: l.postUrl,
	);
	// Face pile: avatars provided by the row (AppView) or derived from posts.
	const uniqueActors =
		linkPost.avatars && linkPost.avatars.length > 0
			? linkPost.avatars
			: getUniqueAvatarUrls(posts);
	const isLoading = needsHydration && fetcher.state === "loading";
	const storyLinks = linkPost.storyLinks ?? [];
	const story = storyLinks.length > 0 ? linkPost.story : undefined;
	// Story cards: post groups sectioned by the article they shared, in the
	// card's link order; unmatched posts (URL variants) last, unheaded.
	const postGroups = Object.entries(groupedPosts);
	const sections: { link?: StoryLink; groups: typeof postGroups }[] = story
		? [linkPost.link, ...storyLinks.map((s) => s.link)]
				.map((link) => ({
					link,
					groups: postGroups.filter(
						([, g]) => g[0]?.linkUrl === (link.sourceUrl ?? link.url),
					),
				}))
				.filter((sec) => sec.groups.length > 0)
		: [];
	const sectioned = new Set(sections.flatMap((sec) => sec.groups));
	sections.push({ groups: postGroups.filter((g) => !sectioned.has(g)) });
	// One article's posts need no header.
	const showHeaders =
		sections.filter((sec) => sec.groups.length > 0).length > 1;
	const isBookmarked = bookmarks.find(
		(bookmark) => bookmark.linkUrl === linkPost.link?.url,
	);

	return (
		<WrapperComponent layout={layout} key={linkPost.link.url}>
			<div ref={containerRef}>
				{story ? (
					<StoryStrip
						story={story}
						lead={linkPost.link}
						others={storyLinks}
						renderCard={(link, meta) => (
							<LinkRep
								link={link}
								instance={instance}
								bsky={bsky}
								layout={layout}
								isBookmarked={bookmarks.find((b) => b.linkUrl === link.url)}
								subscribed={subscribed}
								uniform
								footer={
									<Text as="p" size="2" color="gray" mt="2">
										{meta}
									</Text>
								}
							/>
						)}
					/>
				) : (
					<LinkRep
						link={linkPost.link}
						instance={instance}
						bsky={bsky}
						layout={layout}
						isBookmarked={isBookmarked}
						subscribed={subscribed}
						footer={linkPost.story && <MoreCoverage story={linkPost.story} />}
					/>
				)}
				{linkPost.uniqueActorsCount > 0 && (
					<Box mt="4">
						<Collapsible.Root
							className="CollapsibleRoot"
							open={open}
							onOpenChange={setOpen}
						>
							<SharedByBug
								uniqueActors={uniqueActors}
								uniqueActorsCount={linkPost.uniqueActorsCount}
								open={open}
								layout={layout}
							/>
							<Collapsible.Content>
								<Box mt="5">
									{isLoading && (
										<Flex justify="center" py="4">
											<Spinner size="3" />
										</Flex>
									)}
									{sections.map((sec, i) => (
										<Box key={sec.link?.url ?? "other"}>
											{showHeaders &&
												sec.groups.length > 0 &&
												(sec.link ? (
													<SharedArticle link={sec.link} first={i === 0} />
												) : (
													<Text as="p" size="2" color="gray" mt="7" mb="-3">
														Other articles
													</Text>
												))}
											{sec.groups.map(([postUrl, group]) => (
												<PostRep
													key={postUrl}
													group={group}
													instance={instance}
													bsky={bsky}
													layout={layout}
												/>
											))}
										</Box>
									))}
								</Box>
							</Collapsible.Content>
						</Collapsible.Root>
					</Box>
				)}
			</div>
		</WrapperComponent>
	);
};

export default LinkPostRep;
