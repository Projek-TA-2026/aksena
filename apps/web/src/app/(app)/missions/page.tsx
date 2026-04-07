import { ProtectedRoute } from "@/components/auth/protected-route";
import { MissionsContent } from "@/components/missions/missions-content";

export default async function MissionsPage() {
	return (
		<ProtectedRoute>
			<MissionsContent />
		</ProtectedRoute>
	);
}
