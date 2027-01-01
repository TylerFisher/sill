import { Link, Text } from "@radix-ui/themes";
import type { LinkPost } from "@sill/schema";
import TimeAgo from "javascript-time-ago";
import en from "javascript-time-ago/locale/en";

TimeAgo.addDefaultLocale(en);
const timeAgo = new TimeAgo("en-US");

interface PostAuthor {
	actorUrl: LinkPost["actorUrl"];
	actorName: LinkPost["actorName"];
	actorHandle: LinkPost["actorHandle"];
	actorAvatarUrl: LinkPost["actorAvatarUrl"];
}

interface PostAuthorProps {
	actor: PostAuthor;
	postDate?: LinkPost["postDate"];
	postUrl: LinkPost["postUrl"];
	layout: "default" | "dense";
}

const PostAuthor = ({ actor, postDate, postUrl, layout }: PostAuthorProps) => {
	return (
		<Text
			size={{
				initial: layout === "dense" ? "1" : "2",
				sm: layout === "dense" ? "2" : "3",
			}}
			weight="bold"
			as="p"
			style={{
				marginBottom: "2px",
				whiteSpace: "pre-wrap",
			}}
		>
			{actor.actorName && (
				<Link
					href={actor.actorUrl}
					target="_blank"
					rel="noreferrer"
					underline="hover"
				>
					{actor.actorName}{" "}
				</Link>
			)}
			<Link
				href={actor.actorUrl}
				target="_blank"
				rel="noreferrer"
				underline="none"
			>
				<Text color="gray" weight="regular">
					@{actor.actorHandle}
				</Text>
			</Link>
			{postUrl &&
				postDate &&
				(() => {
					const date = new Date(`${postDate}Z`);
					const isValidDate = !Number.isNaN(date.getTime());

					return isValidDate ? (
						<>
							<Text mx="1" color="gray">
								·
							</Text>
							<Link
								href={postUrl}
								target="_blank"
								rel="noreferrer"
								underline="hover"
							>
								<Text color="gray" weight="regular">
									{timeAgo.format(date, "twitter-now")}
								</Text>
							</Link>
						</>
					) : null;
				})()}
		</Text>
	);
};

export default PostAuthor;
