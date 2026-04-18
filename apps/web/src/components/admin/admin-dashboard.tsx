"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRightLeft, BookOpen, Shield, Users } from "lucide-react";
import Link from "next/link";
import { RecentActivitySection } from "@/components/admin/recent-activity-section";
import { StatCard } from "@/components/stat-card";
import { Button } from "@/components/ui/button";
import { orpc } from "@/utils/orpc";

export default function AdminDashboard() {
	const { data: stats, isLoading } = useQuery(
		orpc.admin.getSystemStats.queryOptions()
	);

	return (
		<div className="space-y-8 p-6">
			<div className="flex items-center gap-3">
				<Shield className="h-8 w-8 text-primary" />
				<div>
					<h1 className="font-bold text-2xl">Admin Dashboard</h1>
					<p className="text-muted-foreground">
						System overview and management
					</p>
				</div>
			</div>

			<section>
				<h2 className="mb-4 font-semibold text-lg">System Statistics</h2>
				{isLoading ? (
					<div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
						{[1, 2, 3, 4].map((i) => (
							<div className="h-24 animate-pulse rounded-lg bg-muted" key={i} />
						))}
					</div>
				) : (
					<div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
						<StatCard
							icon={<Users className="h-5 w-5" />}
							iconClassName="text-blue-500"
							label="Total Users"
							value={stats?.totalUsers.toString() ?? "0"}
						/>
						<StatCard
							icon={<BookOpen className="h-5 w-5" />}
							iconClassName="text-green-500"
							label="Total Books"
							value={stats?.totalBooks.toString() ?? "0"}
						/>
						<StatCard
							icon={<ArrowRightLeft className="h-5 w-5" />}
							iconClassName="text-orange-500"
							label="Total Exchanges"
							value={stats?.totalExchanges.toString() ?? "0"}
						/>
						<StatCard
							icon={<BookOpen className="h-5 w-5" />}
							iconClassName="text-purple-500"
							label="Reading Progress"
							value={stats?.totalReadingProgress.toString() ?? "0"}
						/>
					</div>
				)}
			</section>

			<section>
				<h2 className="mb-4 font-semibold text-lg">Quick Actions</h2>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
					<Link href="/admin/users">
						<Button
							className="h-auto w-full justify-start gap-3 p-4"
							variant="outline"
						>
							<Users className="h-5 w-5 shrink-0" />
							<div className="text-left">
								<div className="font-medium">Users Management</div>
								<div className="font-normal text-muted-foreground text-xs">
									View and manage all users
								</div>
							</div>
						</Button>
					</Link>
					<Link href="/admin/exchanges">
						<Button
							className="h-auto w-full justify-start gap-3 p-4"
							variant="outline"
						>
							<ArrowRightLeft className="h-5 w-5 shrink-0" />
							<div className="text-left">
								<div className="font-medium">Exchanges</div>
								<div className="font-normal text-muted-foreground text-xs">
									Moderate book exchanges
								</div>
							</div>
						</Button>
					</Link>
					<Link href="/admin/moderation">
						<Button
							className="h-auto w-full justify-start gap-3 p-4"
							variant="outline"
						>
							<Shield className="h-5 w-5 shrink-0" />
							<div className="text-left">
								<div className="font-medium">Moderation Queue</div>
								<div className="font-normal text-muted-foreground text-xs">
									Review pending content
								</div>
							</div>
						</Button>
					</Link>
				</div>
			</section>

			<RecentActivitySection />
		</div>
	);
}
