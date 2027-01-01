import { apiSetStoryGrouping } from "~/utils/api-client.server";
import { requireUserFromContext } from "~/utils/context.server";
import type { Route } from "./+types/story-grouping";

export const action = async ({ request, context }: Route.ActionArgs) => {
	await requireUserFromContext(context);
	const formData = await request.formData();
	return apiSetStoryGrouping(request, formData.get("enabled") === "true");
};
