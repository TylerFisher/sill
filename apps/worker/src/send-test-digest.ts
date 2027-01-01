/**
 * Send one user's real daily digest (stories included) to one address, the
 * way `/api/newsletter/send` builds it, without emailing anyone else or
 * saving a digest item. Uses the user's digest settings when they have them.
 *
 * Env:
 *   MAILGUN_API_KEY, EMAIL_DOMAIN       required to send (see email-service)
 *
 * Run from apps/worker:
 *   pnpm digest:test you@example.com            the user with that email
 *   pnpm digest:test you@example.com <userId>   another user's digest, to you
 */

import { isSubscribed } from "@sill/auth";
import { sendDigestEmail } from "@sill/emails";
import { getMergedOccurrences } from "@sill/links";
import { db, digestSettings, user } from "@sill/schema";
import { eq } from "drizzle-orm";

const [to, userId] = process.argv.slice(2);

async function main() {
	if (!to) {
		console.error("Usage: pnpm digest:test <email> [userId]");
		process.exit(1);
	}
	if (!process.env.MAILGUN_API_KEY || !process.env.EMAIL_DOMAIN) {
		console.error("MAILGUN_API_KEY and EMAIL_DOMAIN are required to send.");
		process.exit(1);
	}

	const dbUser = await db.query.user.findFirst({
		where: userId ? eq(user.id, userId) : eq(user.email, to),
	});
	if (!dbUser) {
		console.error(`No user found for ${userId ?? to}.`);
		process.exit(1);
	}
	const settings = await db.query.digestSettings.findFirst({
		where: eq(digestSettings.userId, dbUser.id),
	});

	const links = await getMergedOccurrences({
		userId: dbUser.id,
		hideReposts: settings?.hideReposts,
		limit: settings?.topAmount ?? 10,
		stories: true,
	});
	const stories = links.filter((l) => l.storyLinks?.length).length;
	console.log(`Sending ${links.length} links (${stories} stories) to ${to}…`);

	await sendDigestEmail({
		to,
		subject: "Sill test: daily digest",
		links,
		name: dbUser.name,
		digestUrl: "https://sill.social/digest",
		layout: settings?.layout ?? "default",
		subscribed: await isSubscribed(dbUser.id),
		freeTrialEnd: dbUser.freeTrialEnd ? new Date(dbUser.freeTrialEnd) : null,
	});
	console.log("Sent.");
	process.exit(0);
}

main().catch((e) => {
	console.error("Failed to send test digest:", e);
	process.exit(1);
});
