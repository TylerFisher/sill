import {
	Box,
	Card,
	Flex,
	Heading,
	IconButton,
	Inset,
	Link,
	Text,
} from "@radix-ui/themes";
import type { MostRecentLinkPosts } from "@sill/schema";
import { ChevronLeft, ChevronRight, Layers } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { NavLink } from "react-router";
import { useTheme } from "~/routes/resources/theme-switch";
import styles from "./StoryStrip.module.css";

type StoryLink = NonNullable<MostRecentLinkPosts["link"]>;

export const hostOf = (url: string): string => {
	try {
		return new URL(url).hostname.replace(/^www\./, "");
	} catch {
		return url;
	}
};

export const PublisherIcon = ({ link }: { link: StoryLink }) => {
	const theme = useTheme();
	return (
		<img
			src={
				link.publisherIcon ||
				`https://s2.googleusercontent.com/s2/favicons?domain=${hostOf(link.url)}&sz=32`
			}
			loading="lazy"
			alt=""
			width="16"
			height="16"
			decoding="async"
			style={{
				flexShrink: 0,
				backgroundColor: theme === "dark" ? "white" : "transparent",
			}}
		/>
	);
};

/**
 * Heads a story card's posts about one article. The negative bottom margin
 * offsets PostRep's own top margin so the header sits with its posts.
 */
export const SharedArticle = ({
	link,
	first,
	mb = "-3",
}: {
	link: StoryLink;
	first: boolean;
	/** Default offsets a PostRep's top margin directly below. */
	mb?: "-3" | "3";
}) => (
	<Flex
		align="center"
		gap="2"
		mt={first ? "0" : "7"}
		mb={mb}
		style={{ minWidth: 0 }}
	>
		<PublisherIcon link={link} />
		<Text size="2" truncate>
			<Link
				href={link.giftUrl || link.url}
				target="_blank"
				rel="noreferrer"
				color="gray"
				highContrast
				underline="hover"
				weight="medium"
			>
				{link.title || link.url}
			</Link>
			<Text color="gray">{` · ${link.siteName || hostOf(link.url)}`}</Text>
		</Text>
	</Flex>
);

type StoryRef = NonNullable<MostRecentLinkPosts["story"]>;

/**
 * A single link from a larger story: a quiet pointer inside the card to the
 * rest of the coverage, outside the viewer's network. The count is the
 * story's other links.
 */
export const MoreCoverage = ({ story }: { story: StoryRef }) => {
	const to = `/links/stories/${story.id}`;
	const others = (story.size ?? 1) - 1;
	return (
		<Flex align="start" gap="2" mt="3">
			<Box flexShrink="0" style={{ marginTop: "3px" }}>
				<Layers size={14} color="var(--gray-11)" aria-hidden />
			</Box>
			<Text size="2" color="gray">
				<Link asChild color="gray" highContrast underline="hover">
					<NavLink to={to}>
						{others > 0
							? `${others} more ${others === 1 ? "article" : "articles"} on this story`
							: "More coverage of this story"}
					</NavLink>
				</Link>{" "}
				on the open social web
			</Text>
		</Flex>
	);
};

/**
 * A grouped story card's header: how many of its articles people you follow
 * shared, linking to the story. The slides carry the headlines.
 */
const StoryLabel = ({ story, count }: { story: StoryRef; count: number }) => {
	const to = `/links/stories/${story.id}`;
	return (
		<Flex align="center" gap="2" style={{ minWidth: 0 }}>
			<Layers size={18} color="var(--gray-11)" aria-hidden />
			<Text size="3" weight="medium">
				<Link asChild color="gray" highContrast underline="hover">
					<NavLink to={to}>
						{count} articles on this story from people you follow
					</NavLink>
				</Link>
			</Text>
		</Flex>
	);
};

export interface StripSlide {
	link: StoryLink;
	/** Bottom line, e.g. a share count. Omitted when there's nothing to say. */
	meta?: string;
	/** A full card to show in place of the built-in compact slide. */
	card?: React.ReactNode;
}

interface ArticleStripProps {
	slides: StripSlide[];
	/** Shown left of the prev/next buttons. */
	title: React.ReactNode;
	/** Accessible name for the scrolling list. */
	label: string;
	/** An end card linking to the rest, when there's more than the slides. */
	more?: { count: number; to: string };
}

interface StoryStripProps {
	story: StoryRef;
	/** Lead (most-shared) link; its own count is `story.leadShares`. */
	lead: StoryLink;
	others: NonNullable<MostRecentLinkPosts["storyLinks"]>;
	/** Renders one article as a full link card with `meta` as its footer. */
	renderCard: (link: StoryLink, meta: string) => React.ReactNode;
	/** Network-wide counts (trending), not the viewer's network. */
	everyone?: boolean;
	/** Replaces the default header (left of the prev/next buttons). */
	title?: React.ReactNode;
}

/** A feed story card's articles, each with its network share count. */
const StoryStrip = ({
	story,
	lead,
	others,
	renderCard,
	everyone,
	title,
}: StoryStripProps) => {
	const slides = [
		{
			link: lead,
			meta:
				story.leadShares != null ? `${story.leadShares} shared` : "Most shared",
		},
		...others.map((o) => ({
			link: o.link,
			meta: `${o.uniqueActorsCount} shared`,
		})),
	].map((s) => ({ ...s, card: renderCard(s.link, s.meta) }));
	return (
		<ArticleStrip
			slides={slides}
			title={title ?? <StoryLabel story={story} count={slides.length} />}
			label="Articles on this story"
			// Network-wide, the rest of the story's coverage is one tap away.
			more={
				everyone && (story.size ?? 0) > slides.length
					? {
							count: (story.size ?? 0) - slides.length,
							to: `/links/stories/${story.id}`,
						}
					: undefined
			}
		/>
	);
};

/**
 * Articles as a horizontal scroll-snap strip: each slide is image, publisher,
 * headline and an optional meta line. The next slide peeks in from the right
 * to signal there's more; prev/next buttons sit beside the title.
 */
export const ArticleStrip = ({
	slides,
	title,
	label,
	more,
}: ArticleStripProps) => {
	const trackRef = useRef<HTMLDivElement>(null);
	const [atStart, setAtStart] = useState(true);
	const [atEnd, setAtEnd] = useState(false);

	const updateEnds = () => {
		const el = trackRef.current;
		if (!el) return;
		setAtStart(el.scrollLeft <= 1);
		setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 1);
	};
	useEffect(updateEnds, []);

	// Animated by hand: smooth `scrollBy` on a mandatory-snap track jumps or
	// is ignored in some browsers. Snap is off during the animation so it
	// can't fight it, then restored once the slide is in place.
	const page = (dir: 1 | -1) => {
		const el = trackRef.current;
		if (!el) return;
		const slides = Array.from(el.children) as HTMLElement[];
		const base = slides[0]?.offsetLeft ?? 0;
		const stops = slides.map((c) => c.offsetLeft - base);
		const current = stops.reduce(
			(best, x, i) =>
				Math.abs(x - el.scrollLeft) < Math.abs(stops[best] - el.scrollLeft)
					? i
					: best,
			0,
		);
		const next = Math.min(stops.length - 1, Math.max(0, current + dir));
		const to = Math.min(stops[next], el.scrollWidth - el.clientWidth);
		const from = el.scrollLeft;
		if (
			to === from ||
			window.matchMedia("(prefers-reduced-motion: reduce)").matches
		) {
			el.scrollLeft = to;
			return;
		}
		const duration = 250;
		const start = performance.now();
		el.style.scrollSnapType = "none";
		const step = (now: number) => {
			const t = Math.min(1, (now - start) / duration);
			const eased = 1 - (1 - t) ** 3; // ease-out cubic
			el.scrollLeft = from + (to - from) * eased;
			if (t < 1) requestAnimationFrame(step);
			else el.style.scrollSnapType = "";
		};
		requestAnimationFrame(step);
	};

	return (
		<Box>
			<Flex align="center" justify="between" gap="3" mb="4">
				{title}
				<Flex gap="2" flexShrink="0" display={{ initial: "none", sm: "flex" }}>
					<IconButton
						size="2"
						variant="soft"
						color="gray"
						aria-label="Previous article"
						disabled={atStart}
						onClick={() => page(-1)}
					>
						<ChevronLeft size={18} />
					</IconButton>
					<IconButton
						size="2"
						variant="soft"
						color="gray"
						aria-label="Next article"
						disabled={atEnd}
						onClick={() => page(1)}
					>
						<ChevronRight size={18} />
					</IconButton>
				</Flex>
			</Flex>
			<div
				ref={trackRef}
				className={styles.track}
				onScroll={updateEnds}
				aria-label={label}
			>
				{slides.map(({ link, meta, card }) =>
					card ? (
						<div key={link.url} className={`${styles.slide} ${styles.full}`}>
							{card}
						</div>
					) : (
						<Card key={link.url} className={styles.slide} size="2">
							<Inset clip="padding-box" side="top" pb="current">
								{link.imageUrl ? (
									<img
										src={link.imageUrl}
										alt=""
										loading="lazy"
										decoding="async"
										className={styles.image}
									/>
								) : (
									<div className={styles.image} />
								)}
							</Inset>
							<Flex align="center" gap="2" mb="1" style={{ minWidth: 0 }}>
								<PublisherIcon link={link} />
								<Text size="1" color="gray" truncate>
									{link.siteName || hostOf(link.url)}
								</Text>
							</Flex>
							<Text as="p" size="3" weight="bold" className={styles.title}>
								<Link
									href={link.giftUrl || link.url}
									target="_blank"
									rel="noreferrer"
									underline="hover"
								>
									{link.title || link.url}
								</Link>
							</Text>
							{meta && (
								<Text as="p" size="1" color="gray">
									{meta}
								</Text>
							)}
						</Card>
					),
				)}
				{more && (
					<Card asChild className={`${styles.slide} ${styles.more}`} size="2">
						<NavLink to={more.to}>
							<Flex
								direction="column"
								align="center"
								justify="center"
								gap="3"
								height="100%"
							>
								<Layers size={24} color="var(--gray-11)" aria-hidden />
								<Text size="3" weight="medium" align="center">
									See {more.count} more{" "}
									{more.count === 1 ? "article" : "articles"}
								</Text>
							</Flex>
						</NavLink>
					</Card>
				)}
			</div>
		</Box>
	);
};

export default StoryStrip;
