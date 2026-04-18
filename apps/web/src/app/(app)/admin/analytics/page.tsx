import { Suspense } from "react";
import { AdminAnalyticsClient } from "@/components/admin/admin-analytics-client";
import { ProtectedRoute } from "@/components/auth/protected-route";

export default async function AdminAnalyticsPage() {
	return (
		<ProtectedRoute requireAdmin>
			<Suspense
				fallback={
					<div className="flex h-screen items-center justify-center">
						<div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
					</div>
				}
			>
				<AdminAnalyticsClient />
			</Suspense>
		</ProtectedRoute>
	);
}
