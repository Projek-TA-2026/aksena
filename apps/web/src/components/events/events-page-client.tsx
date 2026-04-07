"use client";

import { useQuery } from "@tanstack/react-query";
import { Calendar, Globe, MapPin, Plus, Users } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { invalidateOptimisticQuery } from "@/components/brainrot/optimistic-infinite-cache";
import { CreateEventForm } from "@/components/events/create-event-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { orpc } from "@/utils/orpc";

function formatEventDate(date: Date) {
	return new Date(date).toLocaleDateString("en-US", {
		weekday: "short",
		month: "short",
		day: "numeric",
		year: "numeric",
	});
}

function formatEventTime(date: Date) {
	return new Date(date).toLocaleTimeString("en-US", {
		hour: "2-digit",
		minute: "2-digit",
	});
}

function eventTypeBadge(eventType: string) {
	switch (eventType) {
		case "ONLINE":
			return (
				<Badge className="gap-1" variant="default">
					<Globe className="h-3 w-3" />
					Online
				</Badge>
			);
		case "OFFLINE":
			return (
				<Badge className="gap-1" variant="secondary">
					<MapPin className="h-3 w-3" />
					Offline
				</Badge>
			);
		case "HYBRID":
			return (
				<Badge className="gap-1" variant="outline">
					<Globe className="h-3 w-3" />
					Hybrid
				</Badge>
			);
		default:
			return null;
	}
}

export function EventsPageClient() {
	const [showCreateForm, setShowCreateForm] = useState(false);

	const { data: eventsData, isLoading } = useQuery(
		orpc.event.list.queryOptions({ input: { upcoming: true } })
	);

	return (
		<div className="flex h-full w-full">
			<div className="flex flex-1 flex-col overflow-hidden">
				<header className="relative z-20 border-border border-b-2 bg-card">
					<div className="container mx-auto flex items-center justify-between px-6 py-3">
						<div className="flex items-center gap-3">
							<div className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-primary bg-primary/20 text-primary">
								<Calendar className="h-5 w-5" />
							</div>
							<div>
								<h1 className="font-bold text-xl">Events</h1>
								<p className="text-muted-foreground text-sm">
									Discover and join community events
								</p>
							</div>
						</div>
						<Button
							className="gap-2 rounded-lg border-2 border-border"
							onClick={() => setShowCreateForm(!showCreateForm)}
						>
							<Plus className="h-4 w-4" />
							Create Event
						</Button>
					</div>
				</header>

				<div className="flex-1 overflow-y-auto">
					<div className="container mx-auto space-y-6 p-6 pb-20">
						{showCreateForm && (
							<CreateEventForm
								onCancel={() => setShowCreateForm(false)}
								onSuccess={() => {
									setShowCreateForm(false);
									invalidateOptimisticQuery(
										orpc.event.list.queryOptions({ input: {} }).queryKey
									);
								}}
							/>
						)}

						{isLoading && (
							<div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
								{Array.from({ length: 6 }).map((_, i) => (
									<div
										className="h-48 animate-pulse rounded-lg bg-muted"
										key={`skeleton-${i.toString()}`}
									/>
								))}
							</div>
						)}

						{eventsData?.events && eventsData.events.length > 0 && (
							<div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
								{eventsData.events.map((event) => (
									<Link href={`/events/${event.id}`} key={event.id}>
										<Card className="cursor-pointer transition-all hover:ring-2 hover:ring-primary/50">
											{event.coverImage && (
												<Image
													alt={event.title}
													className="h-32 w-full object-cover"
													height={128}
													src={event.coverImage}
													width={400}
												/>
											)}
											<CardHeader>
												<div className="flex items-start justify-between gap-2">
													<CardTitle className="font-bold text-base">
														{event.title}
													</CardTitle>
													{eventTypeBadge(event.eventType)}
												</div>
												<CardDescription className="space-y-1">
													<span className="flex items-center gap-1.5">
														<Calendar className="h-3 w-3" />
														{formatEventDate(event.eventDate)} at{" "}
														{formatEventTime(event.eventDate)}
													</span>
													{event.location && (
														<span className="flex items-center gap-1.5">
															<MapPin className="h-3 w-3" />
															{event.location}
														</span>
													)}
												</CardDescription>
											</CardHeader>
											<CardContent>
												<div className="flex items-center justify-between">
													<span className="flex items-center gap-1.5 text-muted-foreground text-sm">
														<Users className="h-3.5 w-3.5" />
														{event._count.rsvps}
														{event.maxParticipants
															? ` / ${event.maxParticipants}`
															: ""}{" "}
														attending
													</span>
													{event.club && (
														<Badge className="text-[0.6rem]" variant="outline">
															{event.club.name}
														</Badge>
													)}
												</div>
											</CardContent>
										</Card>
									</Link>
								))}
							</div>
						)}

						{!isLoading && eventsData?.events?.length === 0 && (
							<div className="flex flex-col items-center justify-center py-20 text-center">
								<Calendar className="mb-4 h-12 w-12 text-muted-foreground" />
								<h2 className="font-semibold text-lg">No upcoming events</h2>
								<p className="mt-1 text-muted-foreground">
									Be the first to create an event for the community!
								</p>
								<Button
									className="mt-4 gap-2"
									onClick={() => setShowCreateForm(true)}
								>
									<Plus className="h-4 w-4" />
									Create Event
								</Button>
							</div>
						)}
					</div>
				</div>
			</div>
		</div>
	);
}
