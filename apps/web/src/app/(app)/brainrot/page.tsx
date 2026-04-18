import { ProtectedRoute } from "@/components/auth/protected-route";
import { ReelFeed } from "@/components/brainrot/reel-feed";

export default async function BrainrotPage() {
	return (
		<ProtectedRoute>
			<div className="h-full">
				<ReelFeed />
			</div>
		</ProtectedRoute>
	);
}
