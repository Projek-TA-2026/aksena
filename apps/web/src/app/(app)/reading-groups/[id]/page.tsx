import { notFound } from "next/navigation";
import { GroupContent } from "@/components/reading-groups/group-content";
import { client } from "@/utils/orpc";

export default async function ReadingGroupPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;

	try {
		const group = await client.community.getReadingGroupById({ groupId: id });
		return <GroupContent group={group} groupId={id} />;
	} catch {
		notFound();
	}
}
