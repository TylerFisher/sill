import * as Collapsible from "@radix-ui/react-collapsible";
import {
	AspectRatio,
	Box,
	Flex,
	Heading,
	Link,
	SegmentedControl,
	Text,
} from "@radix-ui/themes";
import TimeAgo from "javascript-time-ago";
import en from "javascript-time-ago/locale/en";
import groupBy from "object.groupby";
import { Fragment, useState } from "react";
import { NavLink, data, redirect } from "react-router";
import { getUniqueAvatarUrls } from "~/components/linkPosts/LinkPostRep";
import PostRep, { postGroupKey } from "~/components/linkPosts/PostRep";
import SharedByBug from "~/components/linkPosts/SharedByBug";
import { PublisherIcon, hostOf } from "~/components/linkPosts/StoryStrip";
import Layout from "~/components/nav/Layout";
import { apiGetStory } from "~/utils/api-client.server";
import { getUserFromContext } from "~/utils/context.server";
import { useLayout } from "../resources/layout-switch";
import type { Route } from "./+types/story";

TimeAgo.addLocale(en);
const timeAgo = new TimeAgo("en-US");
const ago = (iso: string) => timeAgo.format(new Date(iso), "round-minute");
const fmt = (n: number) => n.toLocaleString("en-US");
const plural = (n: number, one: string, many: string) =>
	`${fmt(n)} ${n === 1 ? one : many}`;

export const meta: Route.MetaFunction = ({ data }) => {
	const top = data && pickTop(data.story.articles);
	return [{ title: `Sill | ${top?.link.title || "Story"}` }];
};

export const loader = async ({
	params,
	context,
	request,
}: Route.LoaderArgs) => {
	const existingUser = await getUserFromContext(context);
	const all = new URL(request.url).searchParams.get("all") === "1";
	const story = await apiGetStory(request, params.id, all);
	if (!story) throw data("Story not found", { status: 404 });
	// Merged stories resolve to the surviving one; send the URL there too.
	if (story.id !== params.id) throw redirect(`/links/stories/${story.id}`);
	return {
		story,
		loggedIn: !!existingUser,
		instance:
			existingUser?.mastodonAccounts[0]?.mastodonInstance?.instance ??
			undefined,
		bsky: existingUser?.blueskyAccounts[0]?.handle ?? undefined,
	};
};

type Article = Route.ComponentProps["loaderData"]["story"]["articles"][number];

/**
 * When an article entered the conversation: its first share, else when the
 * worker placed it in the story. Publish dates are skipped: many are date-only
 * (midnight UTC), which puts a fresh article most of a day early.
 */
const when = (a: Article): string => {
	const shared = a.firstSharedAt ?? a.addedAt;
	// Previous coverage is dated like the appview judges it: the earlier of
	// publish and first share (an old article reshared today is still old).
	if (!a.previous || !a.link.publishedDate) return shared;
	const published = `${a.link.publishedDate}Z`;
	return new Date(published) < new Date(shared) ? published : shared;
};

/** Can this link's title name the story? Not a bare URL or just the site's name. */
const hasHeadline = ({ link }: Article) => {
	const title = link.title?.trim().toLowerCase();
	if (!title || !link.description || /^https?:/.test(title)) return false;
	const host = hostOf(link.url).toLowerCase();
	// "GoFundMe" on gofundme.com: the host with or without its ending.
	return ![link.siteName?.toLowerCase(), host, host.split(".")[0]].includes(
		title,
	);
};

/**
 * The story's top story, which stands in for its title (the story label is
 * AI-written, so it isn't shown): the most-shared current link with a real
 * headline and the publisher's own summary, else the most-shared current link.
 */
const pickTop = (articles: Article[]) => {
	const current = articles
		.filter((a) => !a.previous)
		.sort((a, b) => b.shares - a.shares);
	return current.find(hasHeadline) ?? current[0];
};

/**
 * "Publisher, shared by N people", plus a "N you follow" button that opens
 * their posts when people you follow shared it. The link card already shows
 * the publisher, so it passes `withPublisher={false}`.
 */
type PostProps = {
	instance: string | undefined;
	bsky: string | undefined;
	layout: "default" | "dense";
};

/** The publisher, linking to Sill's page for its domain. */
const Publisher = ({ article }: { article: Article }) => (
	<Text as="p" size="2" color="gray" mt="1">
		<Link asChild weight="medium" color="gray" underline="hover">
			<NavLink to={`/links/domain/${hostOf(article.link.url)}`}>
				{article.link.siteName || hostOf(article.link.url)}
			</NavLink>
		</Link>
	</Text>
);

/** The network's posts about an article, with the same bug and post cards as the feed. */
const NetworkPosts = ({
	article,
	instance,
	bsky,
	layout,
}: { article: Article } & PostProps) => {
	const [open, setOpen] = useState(false);
	const posts = article.posts;
	if (posts.length === 0) return null;
	const groups = Object.entries(groupBy(posts, postGroupKey));
	return (
		<Box mt="3">
			<Collapsible.Root open={open} onOpenChange={setOpen}>
				<SharedByBug
					uniqueActors={getUniqueAvatarUrls(posts)}
					uniqueActorsCount={article.networkShares ?? posts.length}
					open={open}
					layout={layout}
				/>
				<Collapsible.Content>
					<Box mt="5">
						{groups.map(([postUrl, group]) => (
							<PostRep
								key={postUrl}
								group={group}
								instance={instance}
								bsky={bsky}
								layout={layout}
							/>
						))}
					</Box>
				</Collapsible.Content>
			</Collapsible.Root>
		</Box>
	);
};

/** "3 hours ago", or just the day when the publisher only gave a date. */
const published = (date: string) => {
	const d = new Date(`${date}Z`);
	if (Number.isNaN(d.getTime())) return null;
	return d.getTime() % 86_400_000 === 0
		? d.toLocaleDateString("en-US", {
				month: "long",
				day: "numeric",
				timeZone: "UTC",
			})
		: timeAgo.format(d, "round-minute");
};

/**
 * The page's lead: the top article's headline names the story, with the
 * story-wide sentence (children) under it, then the article itself. The
 * publisher is credited by name because the headline is theirs.
 */
const Lead = ({
	article,
	children,
	...postProps
}: {
	article: Article;
	children: React.ReactNode;
} & PostProps) => {
	const { link } = article;
	const href = link.giftUrl || link.url;
	const host = hostOf(link.url);
	const authors = link.authors ?? [];
	const date = link.publishedDate && published(link.publishedDate);
	const showImage = !!link.imageUrl && postProps.layout === "default";
	const site = (
		<Flex gap="2" align="center">
			<PublisherIcon link={link} />
			<Text size="2" weight="medium">
				<Link asChild color="gray" highContrast underline="hover">
					<NavLink to={`/links/domain/${host}`}>
						{link.siteName || host}
					</NavLink>
				</Link>
			</Text>
		</Flex>
	);
	return (
		<article>
			<Heading
				as="h2"
				size={{ initial: "6", sm: "7" }}
				style={{ textWrap: "balance" }}
			>
				<Link
					href={href}
					target="_blank"
					rel="noreferrer"
					color="gray"
					highContrast
					underline="hover"
				>
					{link.title || link.url}
				</Link>
			</Heading>
			{children}
			{showImage ? (
				// Bleeds through the page panel's 1em padding to its edges.
				<Box position="relative" mt="5" style={{ marginInline: "-1em" }}>
					<AspectRatio ratio={16 / 9}>
						<a href={href} target="_blank" rel="noreferrer" tabIndex={-1}>
							<img
								src={link.imageUrl ?? ""}
								alt=""
								width="100%"
								height="100%"
								// Crop from the bottom first: faces sit near the top.
								style={{ objectFit: "cover", objectPosition: "center 20%" }}
							/>
						</a>
					</AspectRatio>
					{/* A tab in the panel's color, like the one on link cards. */}
					<Box
						position="absolute"
						bottom="-1px"
						left="0"
						style={{
							backgroundColor: "var(--gray-1)",
							padding: "var(--space-2) var(--space-4) var(--space-2) 1em",
							borderTopRightRadius: "var(--radius-4)",
						}}
					>
						{site}
					</Box>
				</Box>
			) : (
				<Box mt="4">{site}</Box>
			)}
			{(authors.length > 0 || date) && (
				<Text as="p" size="2" color="gray" mt="2">
					{authors.map((author, i) => (
						<Fragment key={author}>
							{i === 0 ? "By " : i === authors.length - 1 ? " and " : ", "}
							<Link asChild color="gray">
								<NavLink to={`/links/author/${encodeURIComponent(author)}`}>
									{author}
								</NavLink>
							</Link>
						</Fragment>
					))}
					{date && (authors.length > 0 ? `, ${date}` : `Published ${date}`)}
				</Text>
			)}
			{link.description && (
				<Text as="p" size="3" mt="2">
					{link.description}
				</Text>
			)}
			<Box pt="2">
				<NetworkPosts article={article} {...postProps} />
			</Box>
		</article>
	);
};

/** One coverage row: favicon, headline, then who shared it. */
const CoverageRow = ({
	article,
	...postProps
}: { article: Article } & PostProps) => (
	<Flex
		asChild
		gap="3"
		py="4"
		style={{ borderTop: "1px solid var(--gray-a4)" }}
	>
		<li>
			<Box flexShrink="0" style={{ marginTop: "4px" }}>
				<PublisherIcon link={article.link} />
			</Box>
			<Box style={{ minWidth: 0, flex: 1 }}>
				<Text as="p" size="3" weight="medium">
					<Link
						href={article.link.giftUrl || article.link.url}
						target="_blank"
						rel="noreferrer"
						color="gray"
						highContrast
						underline="hover"
					>
						{article.link.title || article.link.url}
					</Link>
				</Text>
				<Publisher article={article} />
				<NetworkPosts article={article} {...postProps} />
			</Box>
		</li>
	</Flex>
);

const Story = ({ loaderData }: Route.ComponentProps) => {
	const { story, loggedIn, instance, bsky } = loaderData;
	const layout = useLayout();
	const [order, setOrder] = useState<"shares" | "timeline">("timeline");

	// Previous coverage (before the story's latest 48h+ lull) gets its own
	// section; the top story and the main list are current coverage only.
	const current = story.articles.filter((a) => !a.previous);
	const previous = story.articles.filter((a) => a.previous);
	const top = pickTop(story.articles);
	const sorted = (list: Article[]) =>
		order === "shares"
			? [...list].sort(
					(a, b) =>
						(b.networkShares ?? 0) - (a.networkShares ?? 0) ||
						b.shares - a.shares,
				)
			: [...list].sort(
					(a, b) => new Date(when(a)).getTime() - new Date(when(b)).getTime(),
				);
	const renderList = (list: Article[]) => {
		const listed = sorted(list);
		return (
			<ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
				{listed.map((a, i) => {
					// Timeline: a heading wherever the time changes.
					const time = ago(when(a));
					const prev = listed[i - 1];
					const heading =
						order === "timeline" && (!prev || ago(when(prev)) !== time);
					return (
						<Fragment key={a.link.url}>
							{heading && (
								<Box asChild mt={i === 0 ? "0" : "4"}>
									<li>
										<Text size="2" weight="medium" color="gray">
											{time}
										</Text>
									</li>
								</Box>
							)}
							<CoverageRow
								article={a}
								instance={instance}
								bsky={bsky}
								layout={layout}
							/>
						</Fragment>
					);
				})}
			</ol>
		);
	};

	return (
		<Layout hideNav={!loggedIn}>
			{top && (
				<Lead article={top} instance={instance} bsky={bsky} layout={layout}>
					<Text as="p" size="3" color="gray" mt="3">
						{plural(story.shares, "person", "people")}
						{` ${story.shares === 1 ? "has" : "have"} shared `}
						{plural(story.linkCount, "link", "links")} since this story broke{" "}
						{ago(story.firstSharedAt ?? story.startedAt)}
						{story.networkShares
							? `, including ${plural(story.networkShares, "person", "people")} you follow.`
							: "."}
					</Text>
				</Lead>
			)}

			{story.articles.length > 0 && (
				<Box mt="7">
					<Flex align="center" justify="between" gap="3" mb="3" wrap="wrap">
						<Heading as="h3" size="4">
							Coverage
						</Heading>
						<SegmentedControl.Root
							size="1"
							value={order}
							onValueChange={(v) => setOrder(v as "shares" | "timeline")}
						>
							<SegmentedControl.Item value="timeline">
								Timeline
							</SegmentedControl.Item>
							<SegmentedControl.Item value="shares">
								Most shared
							</SegmentedControl.Item>
						</SegmentedControl.Root>
					</Flex>
					{renderList(current)}
					{previous.length > 0 && (
						<>
							<Heading as="h3" size="4" mt="7" mb="1">
								Previous coverage
							</Heading>
							<Text as="p" size="2" color="gray" mb="3">
								From before this latest round of coverage.
							</Text>
							{renderList(previous)}
						</>
					)}
					{story.linkCount > story.articles.length && (
						<Text as="p" size="2" mt="5">
							<Link asChild color="gray" underline="always">
								<NavLink to="?all=1">
									Show all {fmt(story.linkCount)} links
								</NavLink>
							</Link>
						</Text>
					)}
				</Box>
			)}
		</Layout>
	);
};

export default Story;
