import { notFound } from "next/navigation";

import { EventDetailClient } from "@/components/events/event-detail-client";

export default async function EventPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;

	if (!id) {
		notFound();
	}

	return <EventDetailClient eventId={id} />;
}
