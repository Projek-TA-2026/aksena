import { Suspense } from "react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { ReadingListContent } from "@/components/reading/reading-list-content";
import { ReadingListSkeleton } from "@/components/reading/reading-list-skeleton";

export default async function ReadingListPage() {
	return (
		<ProtectedRoute>
			<Suspense fallback={<ReadingListSkeleton />}>
				<ReadingListContent />
			</Suspense>
		</ProtectedRoute>
	);
}
