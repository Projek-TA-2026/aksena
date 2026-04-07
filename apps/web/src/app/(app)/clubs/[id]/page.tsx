import { notFound } from "next/navigation";

import { ClubContent } from "@/components/clubs/club-content";

export default async function ClubPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;

	if (!id) {
		notFound();
	}

	return <ClubContent clubId={id} />;
}
