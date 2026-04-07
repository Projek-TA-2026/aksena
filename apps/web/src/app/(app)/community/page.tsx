import { Suspense } from "react";
import { CommunityPageClient } from "@/components/community/community-page-client";

export default function CommunityPage() {
	return (
		<Suspense>
			<CommunityPageClient />
		</Suspense>
	);
}
