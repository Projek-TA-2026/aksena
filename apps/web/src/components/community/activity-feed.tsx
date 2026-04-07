"use client";

import { Star, Zap } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { getInitials, getUserAvatarUrl } from "@/lib/image";

interface Activity {
	id: string;
	type: "REVIEW" | "COMPLETED" | "ACHIEVEMENT";
	user: {
		id: string;
		name: string;
		image: string | null;
	};
	book?: {
		id: string;
		title: string;
	};
	achievement?: {
		name: string;
		description: string;
	};
	rating?: number;
	timestamp: Date;
}

export function ActivityFeed({ activities }: { activities?: Activity[] }) {
	return (
		<section className="space-y-4">
			<h2 className="flex items-center gap-2 font-extrabold text-lg">
				<Zap className="h-5 w-5 text-primary" />
				Activity Feed
			</h2>

			{activities?.map((activity) => (
				<Card
					className="border-2 border-border bg-card shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md"
					key={activity.id}
				>
					<CardContent className="p-5">
						<div className="flex gap-4">
							<Avatar className="border-2 border-border">
								<AvatarImage
									alt={activity.user.name}
									src={getUserAvatarUrl(activity.user.image)}
								/>
								<AvatarFallback className="font-bold">
									{getInitials(activity.user.name)}
								</AvatarFallback>
							</Avatar>
							<div className="flex-1 space-y-1">
								<div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-sm">
									<span className="font-extrabold">{activity.user.name}</span>
									<span className="font-medium text-muted-foreground">
										{activity.type === "REVIEW" && "reviewed"}
										{activity.type === "COMPLETED" && "finished reading"}
										{activity.type === "ACHIEVEMENT" && "earned a badge"}
									</span>

									{activity.book && (
										<span className="font-bold text-primary">
											{activity.book.title}
										</span>
									)}
								</div>
								<p className="font-bold text-muted-foreground text-xs uppercase tracking-wider">
									{new Date(activity.timestamp).toLocaleDateString()}
								</p>
							</div>
						</div>

						{activity.type === "REVIEW" && activity.book && (
							<div className="mt-4 flex gap-4 rounded-xl border-2 border-border border-dashed bg-muted/50 p-4">
								<div className="flex flex-col gap-2">
									<div className="flex text-amber-500">
										{[1, 2, 3, 4, 5].map((star) => (
											<Star
												className={`h-4 w-4 ${star <= (activity.rating ?? 0) ? "fill-current drop-shadow-sm" : ""}`}
												key={`${activity.id}-star-${star}`}
											/>
										))}
									</div>
								</div>
							</div>
						)}

						{activity.type === "ACHIEVEMENT" && activity.achievement && (
							<div className="mt-4 rounded-xl border-2 border-border bg-gradient-to-br from-primary/10 to-accent/10 p-4 shadow-inner">
								<div className="flex items-center gap-4">
									<div>
										<h3 className="font-black text-foreground text-sm">
											{activity.achievement.name}
										</h3>
										<p className="font-medium text-muted-foreground text-xs">
											{activity.achievement.description}
										</p>
									</div>
								</div>
							</div>
						)}
					</CardContent>
				</Card>
			))}
		</section>
	);
}
