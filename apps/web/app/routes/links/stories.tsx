import {
	Box,
	Card,
	Flex,
	Heading,
	Link,
	SegmentedControl,
	Spinner,
	Text,
} from "@radix-ui/themes";
import { Suspense } from "react";
import { Await, NavLink, redirect, useSearchParams } from "react-router";
import LinkRep from "~/components/linkPosts/LinkRep";
import Layout from "~/components/nav/Layout";
import { apiGetStories } from "~/utils/api-client.server";
import { getUserFromContext } from "~/utils/context.server";
import { useLayout } from "../resources/layout-switch";
import type { Route } from "./+types/stories";

const DAY_OPTIONS = ["1", "3", "7"];

export const meta: Route.MetaFunction = () => [{ title: "Sill | Stories" }];

export const loader = async ({ context, request }: Route.LoaderArgs) => {
	const existingUser = await getUserFromContext(context);
	const params = new URL(request.url).searchParams;
	// Global stories are public; the network view needs an account.
	const scope = params.get("scope") === "global" ? "global" : "network";
	if (scope === "network" && !existingUser) {
		throw redirect("/links/stories?scope=global");
	}
	const param = params.get("days") ?? "3";
	const days = DAY_OPTIONS.includes(param) ? param : "3";
	return {
		stories: apiGetStories(request, Number(days), scope),
		days,
		scope,
		loggedIn: !!existingUser,
		subscribed: existingUser?.subscriptionStatus ?? "free",
		instance:
			existingUser?.mastodonAccounts[0]?.mastodonInstance?.instance ??
			undefined,
		bsky: existingUser?.blueskyAccounts[0]?.handle ?? undefined,
	};
};

const Stories = ({ loaderData }: Route.ComponentProps) => {
	const { stories, days, scope, loggedIn, subscribed, instance, bsky } =
		loaderData;
	const layout = useLayout();
	const [searchParams, setSearchParams] = useSearchParams();
	const setParam = (key: string, value: string) => {
		const next = new URLSearchParams(searchParams);
		next.set(key, value);
		setSearchParams(next);
	};

	return (
		<Layout hideNav={!loggedIn}>
			<Flex justify="between" align="center" mb="4" gap="3" wrap="wrap">
				<Heading as="h2">Stories</Heading>
				<Flex gap="3" wrap="wrap">
					{loggedIn && (
						<SegmentedControl.Root
							value={scope}
							onValueChange={(v) => setParam("scope", v)}
						>
							<SegmentedControl.Item value="network">
								Your network
							</SegmentedControl.Item>
							<SegmentedControl.Item value="global">
								Everyone
							</SegmentedControl.Item>
						</SegmentedControl.Root>
					)}
					<SegmentedControl.Root
						value={days}
						onValueChange={(d) => setParam("days", d)}
					>
						{DAY_OPTIONS.map((d) => (
							<SegmentedControl.Item key={d} value={d}>
								{d === "1" ? "24 hours" : `${d} days`}
							</SegmentedControl.Item>
						))}
					</SegmentedControl.Root>
				</Flex>
			</Flex>
			<Text as="p" color="gray" mb="5">
				{scope === "global"
					? "Groups of links people across the open social web are sharing about the same story."
					: "Groups of links your network is sharing about the same story."}
			</Text>

			<Suspense
				key={`${scope}-${days}`}
				fallback={
					<Flex justify="center" py="6">
						<Spinner size="3" />
					</Flex>
				}
			>
				<Await
					resolve={stories}
					errorElement={
						<Text as="p">Failed to load stories. Try refreshing the page.</Text>
					}
				>
					{(stories) =>
						stories.length === 0 ? (
							<Text as="p">No stories yet. Try a longer time range.</Text>
						) : (
							<Flex direction="column" gap="6">
								{stories.map((story) => (
									<Card key={story.id} size="3">
										{/* No story label: it's AI-written. The cards below
										    carry the publishers' own headlines. */}
										<Text as="p" size="2" color="gray" mb="4">
											<Link asChild color="gray" highContrast underline="hover">
												<NavLink to={`/links/stories/${story.id}`}>
													{/* Global `shares` sums per-link sharers (people
													    can count twice); network `shares` is people. */}
													{scope === "global"
														? `${story.shares} shares across ${story.links.length} links`
														: `${story.shares} ${story.shares === 1 ? "person" : "people"} shared ${story.links.length} links`}
												</NavLink>
											</Link>
										</Text>
										<Flex direction="column" gap="4">
											{story.links.map(
												(l) =>
													l.link && (
														<Box key={l.link.url}>
															<LinkRep
																link={{
																	...l.link,
																	url: l.link.giftUrl || l.link.url,
																}}
																instance={instance}
																bsky={bsky}
																layout={layout}
																toolbar={false}
																isBookmarked={undefined}
																subscribed={subscribed}
															/>
															<Text size="1" color="gray">
																Shared by {l.uniqueActorsCount}
															</Text>
														</Box>
													),
											)}
										</Flex>
									</Card>
								))}
							</Flex>
						)
					}
				</Await>
			</Suspense>
		</Layout>
	);
};

export default Stories;
