import {
	Box,
	Button,
	Callout,
	Flex,
	Heading,
	Separator,
	Spinner,
	Text,
} from "@radix-ui/themes";
import type { SubscriptionStatus } from "@sill/schema";
import { TrendingUp } from "lucide-react";
import { Suspense } from "react";
import { Await, NavLink } from "react-router";
import LinkRep from "~/components/linkPosts/LinkRep";
import NumberRanking from "~/components/linkPosts/NumberRanking";
import PostRep from "~/components/linkPosts/PostRep";
import StoryStrip, { MoreCoverage } from "~/components/linkPosts/StoryStrip";
import Layout from "~/components/nav/Layout";
import { apiGetNetworkTopTen } from "~/utils/api-client.server";
import { getUserFromContext } from "~/utils/context.server";
import { useLayout } from "../resources/layout-switch";
import type { Route } from "./+types/trending";

export const meta: Route.MetaFunction = () => [{ title: "Sill | Trending" }];

export const loader = async ({ context, request }: Route.LoaderArgs) => {
	const existingUser = await getUserFromContext(context);
	let subscribed: SubscriptionStatus = "free";
	if (existingUser) {
		subscribed = existingUser.subscriptionStatus;
	}

	const topTen = apiGetNetworkTopTen(request);

	return {
		existingUser,
		topTen,
		subscribed,
	};
};

const PromoContent = () => (
	<Flex justify="center" align="center" direction="column" gap="2">
		<Text as="p">Want to see the most popular links in your own network? </Text>
		<Flex gap="2">
			<NavLink to="/accounts/signup">
				<Button type="button" size="3">
					Sign up for Sill
				</Button>
			</NavLink>
			<NavLink to="/accounts/login">
				<Button type="button" size="3">
					Log in
				</Button>
			</NavLink>
		</Flex>
	</Flex>
);

const TopTen = ({ loaderData }: Route.ComponentProps) => {
	const { existingUser, topTen } = loaderData;
	const layout = useLayout();
	// The rank, and why: how many people are sharing the item right now.
	const rankRow = (
		n: number,
		linkPost: {
			uniqueActorsCount: number;
			story?: { size?: number };
			storyLinks?: unknown[];
		},
	) => {
		const people = linkPost.uniqueActorsCount;
		const who = `${people.toLocaleString("en-US")} ${people === 1 ? "person is" : "people are"} sharing`;
		const articles = linkPost.storyLinks?.length
			? Math.max(linkPost.story?.size ?? 0, linkPost.storyLinks.length + 1)
			: 0;
		return (
			<Flex align="center" gap="3" style={{ minWidth: 0 }}>
				<NumberRanking ranking={n} layout={layout} />
				<Text size={layout === "dense" ? "2" : "3"} color="gray">
					{articles
						? `${who} ${articles.toLocaleString("en-US")} articles on this story`
						: `${who} this`}
				</Text>
			</Flex>
		);
	};

	return (
		<>
			{!existingUser && (
				<Box
					position="fixed"
					width="100%"
					bottom="0"
					p="4"
					style={{
						backgroundColor: "var(--accent-1)",
						zIndex: 2,
						borderTop: "1px solid var(--accent-11)",
					}}
				>
					<PromoContent />
				</Box>
			)}

			<Layout hideNav={!existingUser}>
				<Flex justify="between" align="center" mb="4">
					<Heading as="h2">Trending links</Heading>
				</Flex>

				<Callout.Root my="4">
					<Callout.Icon>
						<TrendingUp />
					</Callout.Icon>
					<Callout.Text>
						Trending shows the links people are sharing most right now, counted
						across all of Bluesky and the Mastodon accounts Sill users follow.
						Articles about the same news are grouped into one story.
					</Callout.Text>
				</Callout.Root>

				<Suspense
					fallback={
						<Box>
							<Flex justify="center">
								<Spinner size="3" />
							</Flex>
						</Box>
					}
				>
					<Await resolve={topTen}>
						{(topTen) => (
							<Box mb={!existingUser ? "100px" : "0"}>
								{topTen.map((linkPost, index) => (
									<>
										<Box key={linkPost.link?.id}>
											{linkPost.link &&
											linkPost.storyLinks?.length &&
											linkPost.story ? (
												<Box mb={layout === "default" ? "5" : "0"}>
													<StoryStrip
														story={linkPost.story}
														lead={linkPost.link}
														others={linkPost.storyLinks}
														everyone
														title={rankRow(index + 1, linkPost)}
														renderCard={(link) => (
															<LinkRep
																link={{
																	...link,
																	url: link.giftUrl || link.url,
																}}
																instance={undefined}
																bsky={undefined}
																layout={layout}
																toolbar={false}
																isBookmarked={undefined}
																subscribed={loaderData.subscribed}
																uniform
															/>
														)}
													/>
												</Box>
											) : (
												linkPost.link && (
													<>
														<Box mb="4">{rankRow(index + 1, linkPost)}</Box>
														<LinkRep
															link={{
																...linkPost.link,
																url: linkPost.link.giftUrl || linkPost.link.url,
															}}
															instance={undefined}
															bsky={undefined}
															layout={layout}
															toolbar={false}
															isBookmarked={undefined}
															subscribed={loaderData.subscribed}
															footer={
																linkPost.story && (
																	<MoreCoverage story={linkPost.story} />
																)
															}
														/>
													</>
												)
											)}

											{linkPost.posts && (
												<>
													<Heading
														as="h3"
														size={layout === "dense" ? "1" : "3"}
													>
														Most popular post
													</Heading>
													<Box mt="-4">
														<PostRep
															group={linkPost.posts.map((post) => ({
																...post,
																repostActorAvatarUrl: null,
																repostActorHandle: null,
																repostActorName: null,
																repostActorUrl: null,
															}))}
															key={linkPost.posts[0].postUrl}
															instance={undefined}
															bsky={undefined}
															toolbar={false}
															layout={layout}
														/>
													</Box>
												</>
											)}
										</Box>
										{index < topTen.length - 1 && layout === "default" && (
											<Separator size="4" my="7" />
										)}

										{index < topTen.length - 1 && layout === "dense" && (
											<Box my="5" />
										)}
									</>
								))}
							</Box>
						)}
					</Await>
				</Suspense>
			</Layout>
		</>
	);
};

export default TopTen;
