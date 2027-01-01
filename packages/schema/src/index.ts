import { z } from "zod";

// Re-export database connection and migration functions
export { db, runMigrations, withAdvisoryLock } from "./db.js";

// Re-export all database schema
export * from "./schema.js";

// Re-export inferred types
import type {
  user,
  subscription,
  polarProduct,
  digestItem,
  digestRssFeed,
  digestSettings,
  notificationItem,
  notificationGroup,
  mutePhrase,
  filterPreset,
  termsUpdate,
  termsAgreement,
  bookmark,
  list,
  mastodonAccount,
  mastodonInstance,
  blueskyAccount,
  deviceToken,
  mobileTokenExchange,
} from "./schema.js";

// Database table types
export type User = typeof user.$inferSelect;
export type NewUser = typeof user.$inferInsert;

// A link's card metadata and one share of it, as Sill renders them. These used
// to be the `link` and `link_post_denormalized` tables; the AppView serves both now.
export const postType = {
  enumValues: ["bluesky", "mastodon", "atbookmark"] as const,
};

export type Link = {
  id: string;
  url: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  giftUrl: string | null;
  metadata: Record<string, unknown> | null;
  scraped: boolean | null;
  publishedDate: string | null;
  authors: string[] | null;
  siteName: string | null;
  topics: string[] | null;
};

type PostImage = { url: string; alt: string };
type PostType = (typeof postType.enumValues)[number];

export type LinkPost = {
  id: string;
  linkUrl: string;
  postUrl: string;
  postText: string;
  postDate: string;
  postType: PostType;
  postImages: PostImage[] | null;
  actorUrl: string;
  actorHandle: string;
  actorName: string | null;
  actorAvatarUrl: string | null;
  quotedActorUrl: string | null;
  quotedActorHandle: string | null;
  quotedActorName: string | null;
  quotedActorAvatarUrl: string | null;
  quotedPostUrl: string | null;
  quotedPostText: string | null;
  quotedPostDate: string | null;
  quotedPostType: PostType | null;
  quotedPostImages: PostImage[] | null;
  repostActorUrl: string | null;
  repostActorHandle: string | null;
  repostActorName: string | null;
  repostActorAvatarUrl: string | null;
  userId: string;
  listId: string | null;
};

/**
 * The post a reply is replying to, resolved from a hydrated share's `parent`
 * and rendered above the reply as its own card. A subset of `LinkPost` — the
 * author line + body, plus the `quoted*` fields since a parent can itself be a
 * quote post (the share's `parent.subject`).
 */
export type RenderedParentPost = Pick<
  LinkPost,
  | "actorUrl"
  | "actorName"
  | "actorHandle"
  | "actorAvatarUrl"
  | "postUrl"
  | "postDate"
  | "postText"
  | "postType"
  | "postImages"
  | "quotedActorUrl"
  | "quotedActorName"
  | "quotedActorHandle"
  | "quotedActorAvatarUrl"
  | "quotedPostUrl"
  | "quotedPostText"
  | "quotedPostDate"
  | "quotedPostType"
  | "quotedPostImages"
>;

/**
 * A `LinkPost` as rendered from a hydrated AppView share. These are render-time
 * annotations from the share, not `LinkPost` fields:
 * - `sources`: canonical source attribution (`"follows"`, a Bluesky feed/list
 *   at-URI, or `mastodon-list://…`) — which feed/list/follow surfaced the share,
 *   for the per-share source badge.
 * - `collection`: the share's atproto collection NSID (e.g. `app.bsky.feed.post`,
 *   `mastodon.status`, `network.cosmik.card`, `site.standard.document`) — drives
 *   the source logo without sniffing the post body.
 * - `parent`: when the share is a reply, the post it replies to (shown above).
 */
export type RenderedLinkPost = LinkPost & {
  sources?: string[] | null;
  collection?: string | null;
  parent?: RenderedParentPost | null;
  // 0–10 review score for collections that carry one (Popfeed reviews). The web
  // feed renders it as lucide stars; other surfaces show the unicode stars baked
  // into postText.
  rating?: number | null;
};

export type Subscription = typeof subscription.$inferSelect;
export type NewSubscription = typeof subscription.$inferInsert;

export type PolarProduct = typeof polarProduct.$inferSelect;
export type NewPolarProduct = typeof polarProduct.$inferInsert;

export type DigestItem = typeof digestItem.$inferSelect;
export type NewDigestItem = typeof digestItem.$inferInsert;

export type DigestRssFeed = typeof digestRssFeed.$inferSelect;
export type NewDigestRssFeed = typeof digestRssFeed.$inferInsert;

export type DigestSettings = typeof digestSettings.$inferSelect;
export type NewDigestSettings = typeof digestSettings.$inferInsert;

export type NotificationItem = typeof notificationItem.$inferSelect;
export type NewNotificationItem = typeof notificationItem.$inferInsert;

export type NotificationGroup = typeof notificationGroup.$inferSelect;
export type NewNotificationGroup = typeof notificationGroup.$inferInsert;

export type MutedPhrase = typeof mutePhrase.$inferSelect;
export type NewMutedPhrase = typeof mutePhrase.$inferInsert;

export type FilterPreset = typeof filterPreset.$inferSelect;
export type NewFilterPreset = typeof filterPreset.$inferInsert;

export type TermsUpdate = typeof termsUpdate.$inferSelect;
export type NewTermsUpdate = typeof termsUpdate.$inferInsert;

export type TermsAgreement = typeof termsAgreement.$inferSelect;
export type NewTermsAgreement = typeof termsAgreement.$inferInsert;

export type Bookmark = typeof bookmark.$inferSelect;
export type NewBookmark = typeof bookmark.$inferInsert;

export type List = typeof list.$inferSelect;
export type NewList = typeof list.$inferInsert;

export type MastodonAccount = typeof mastodonAccount.$inferSelect;
export type NewMastodonAccount = typeof mastodonAccount.$inferInsert;

export type MastodonInstance = typeof mastodonInstance.$inferSelect;
export type NewMastodonInstance = typeof mastodonInstance.$inferInsert;

export type BlueskyAccount = typeof blueskyAccount.$inferSelect;
export type NewBlueskyAccount = typeof blueskyAccount.$inferInsert;

export type DeviceToken = typeof deviceToken.$inferSelect;
export type NewDeviceToken = typeof deviceToken.$inferInsert;

export type MobileTokenExchange = typeof mobileTokenExchange.$inferSelect;
export type NewMobileTokenExchange = typeof mobileTokenExchange.$inferInsert;

/**
 * Summary card the AppView returns on the first page of `by-author` / `by-domain`
 * (its `about` field). Drives the header topper on those pages: a publisher
 * (by-domain) or journalist (by-author) identity plus activity counts scoped to
 * the same query/window/filters as the listing.
 */
export interface AboutCard {
  /** Publisher site name (by-domain) or scraped byline (by-author); falls back
   *  to the queried key when none is on file. */
  name: string;
  /** Echo of what was queried — the domain, or the normalized author tokens. */
  query: string;
  /** Publisher icon — the primary brand's app-icon, by-domain only. */
  faviconUrl?: string;
  /** Publisher homepage (by-domain only). */
  homepageUrl?: string;
  /** Publisher blurb (by-domain only); empty until the homepage scrape lands. */
  description?: string;
  /** A Bluesky DID to link to an account — the publication's (by-publication
   *  primary; domain-as-handle or a verified brand match) or the journalist's
   *  (by-author; a verified, uniquely-corroborated match). Omitted when there's
   *  no safe match. */
  did?: string;
  /** The resolved account's full Bluesky profile — present alongside `did`.
   *  Render the card as a profile card when this is set. */
  account?: {
    did: string;
    handle?: string;
    displayName?: string;
    avatarUrl?: string;
    bannerUrl?: string;
    description?: string;
  };
  /** The journalist's page on the publication (by-author only). */
  authorUrl?: string;
  /** The journalist's social-profile URLs (by-author only). */
  socials?: string[];
  /**
   * Publications under this key, most-prominent first:
   * - by-author → distinct site names this byline writes for.
   * - by-domain → the brands hosted on the domain (site_name varies by path);
   *   `name` is the dominant brand and is the first entry. Omitted when the host
   *   carries a single brand.
   */
  publications?: string[];
  /** Distinct canonical articles shared in scope over the window. */
  articleCount: number;
  /** Share events in scope over the window. */
  shareCount: number;
  /** Distinct accounts who shared, in scope over the window. */
  sharerCount: number;
}

/**
 * A `Link` as rendered from an AppView `UrlItem`, plus render-time metadata that
 * isn't a `link` column:
 * - `publisherIcon`: the publisher's brand icon (app-icon/favicon) for this URL,
 *   shown next to the domain on the card (AppView `publisherIcon`).
 * (`siteName` already prefers the article's own scraped name, falling back to
 * the AppView's `publisherName` only when the article scrape lacked one.)
 */
export type RenderedLink = Link & {
  publisherIcon?: string | null;
  // The original AppView URL when `url` was rewritten for display (Popfeed work
  // URNs → popfeed.social pages). Hydration keys off this so the AppView is
  // queried by the URL it actually indexed. Equals `url` when not rewritten.
  sourceUrl?: string | null;
  // Popfeed work type (`movie`, `tvShow`, `video_game`) for the review poster
  // card's type label. Null for everything else.
  workType?: string | null;
};

// Composite types
export interface MostRecentLinkPosts {
  uniqueActorsCount: number;
  link: RenderedLink | null;
  posts?: RenderedLinkPost[];
  // Up to a few sharer avatar URLs for a face-pile preview. Lets the list
  // render "shared by" without hydrating every post upfront; posts are loaded
  // on demand when a card is expanded.
  avatars?: string[];
  /**
   * The story this link belongs to. With `storyLinks`, the entry
   * groups it (lead link = `link`); without, it's a single link from it.
   */
  story?: {
    id: string;
    label?: string;
    /** The story's links across all of Bluesky. */
    size?: number;
    /** Grouped entries: the lead link's own share count. */
    leadShares?: number;
  };
  /** The story's other links, most-shared first, with their own share counts. */
  storyLinks?: { link: RenderedLink; uniqueActorsCount: number }[];
}

export interface NotificationQuery {
  category: {
    id: string;
    name: string;
    type: string;
    values?: {
      id: string;
      name: string;
    }[];
  };
  operator: string;
  value: string | number;
}

export interface ListOption {
  name: string;
  uri: string;
  type: "bluesky" | "mastodon";
  subscribed: boolean;
}

export type SubscriptionStatus = "free" | "trial" | "plus";

export interface AccountWithInstance extends MastodonAccount {
  mastodonInstance: MastodonInstance;
  lists: List[];
}
export const codeQueryParam = "code";
export const targetQueryParam = "target";
export const typeQueryParam = "type";
export const redirectToQueryParam = "redirectTo";

const types = [
  "onboarding",
  "reset-password",
  "change-email",
  "2fa",
  "add-email",
] as const;
export const VerificationTypeSchema = z.enum(types);
export type VerificationTypes = z.infer<typeof VerificationTypeSchema>;
