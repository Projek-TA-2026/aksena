import { AchievementsContent } from "@/components/achievements/achievements-content";
import { ProtectedRoute } from "@/components/auth/protected-route";

export default async function AchievementsPage() {
	return (
		<ProtectedRoute>
			<AchievementsContent />
		</ProtectedRoute>
	);
}
