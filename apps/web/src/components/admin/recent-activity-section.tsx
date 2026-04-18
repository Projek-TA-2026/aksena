"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRightLeft, BookOpen, LayoutDashboard, Users } from "lucide-react";
import { orpc } from "@/utils/orpc";

const getActivityIcon = (type: string) => {
	if (type === "USER_JOINED") {
		return <Users className="h-4 w-4 text-blue-500" />;
	}

	if (type === "EXCHANGE_CREATED") {
		return <ArrowRightLeft className="h-4 w-4 text-orange-500" />;
	}

	return <BookOpen className="h-4 w-4 text-green-500" />;
};

export function RecentActivitySection() {
	const { data: activities, isLoading } = useQuery(
		orpc.admin.getRecentActivity.queryOptions({ input: { limit: 10 } })
	);

	const renderActivityContent = () => {
		if (isLoading) {
			return (
				<div className="space-y-3">
					{[1, 2, 3].map((i) => (
						<div className="h-12 animate-pulse rounded-lg bg-muted" key={i} />
					))}
				</div>
			);
		}

		if (activities && activities.length > 0) {
			return (
				<div className="space-y-1 rounded-lg border bg-card">
					{activities.map((activity) => (
						<div
							className="flex items-center gap-3 border-border/50 border-b p-3 last:border-b-0"
							key={activity.id}
						>
							<div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted">
								{getActivityIcon(activity.type)}
							</div>
							<div className="min-w-0 flex-1">
								<p className="truncate text-sm">{activity.description}</p>
								<p className="text-muted-foreground text-xs">
									{new Date(activity.timestamp).toLocaleDateString("en-US", {
										month: "short",
										day: "numeric",
										hour: "2-digit",
										minute: "2-digit",
									})}
								</p>
							</div>
						</div>
					))}
				</div>
			);
		}

		return (
			<div className="rounded-lg border bg-card p-6 text-center text-muted-foreground">
				<LayoutDashboard className="mx-auto mb-2 h-8 w-8 opacity-50" />
				<p>No recent activity</p>
			</div>
		);
	};

	return (
		<section>
			<h2 className="mb-4 font-semibold text-lg">Recent Activity</h2>
			{renderActivityContent()}
		</section>
	);
}
