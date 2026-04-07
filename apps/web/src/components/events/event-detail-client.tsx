"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import {
	ArrowLeft,
	Calendar,
	Clock,
	Globe,
	MapPin,
	Star,
	Trash2,
	Users,
	X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { invalidateOptimisticQuery } from "@/components/brainrot/optimistic-infinite-cache";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { authClient } from "@/lib/auth-client";
import { orpc } from "@/utils/orpc";

function formatDate(date: Date) {
	return new Date(date).toLocaleDateString("en-US", {
		weekday: "long",
		month: "long",
		day: "numeric",
		year: "numeric",
	});
}

function formatTime(date: Date) {
	return new Date(date).toLocaleTimeString("en-US", {
		hour: "2-digit",
		minute: "2-digit",
	});
}

function EventTypeBadge({ type }: { type: string }) {
	if (type === "ONLINE") {
		return (
			<Badge className="gap-1" variant="default">
				<Globe className="h-3 w-3" />
				Online
			</Badge>
		);
	}
	if (type === "OFFLINE") {
		return (
			<Badge className="gap-1" variant="secondary">
				<MapPin className="h-3 w-3" />
				Offline
			</Badge>
		);
	}
	return (
		<Badge className="gap-1" variant="outline">
			<Globe className="h-3 w-3" />
			Hybrid
		</Badge>
	);
}

function RsvpSection({
	eventId,
	currentRsvp,
	isPending,
	onRsvp,
	onCancel,
}: {
	eventId: string;
	currentRsvp: { status: string } | null;
	isPending: boolean;
	onRsvp: (args: { eventId: string; status: "GOING" | "INTERESTED" }) => void;
	onCancel: (args: { eventId: string }) => void;
}) {
	return (
		<Card>
			<CardHeader>
				<CardTitle>Your RSVP</CardTitle>
			</CardHeader>
			<CardContent className="flex flex-wrap gap-2">
				{currentRsvp && (
					<>
						<Button
							disabled={isPending}
							onClick={() => onRsvp({ eventId, status: "GOING" })}
							variant={currentRsvp.status === "GOING" ? "default" : "outline"}
						>
							<Calendar className="mr-2 h-4 w-4" />
							Going
						</Button>
						<Button
							disabled={isPending}
							onClick={() => onRsvp({ eventId, status: "INTERESTED" })}
							variant={
								currentRsvp.status === "INTERESTED" ? "default" : "outline"
							}
						>
							<Star className="mr-2 h-4 w-4" />
							Interested
						</Button>
						<Button
							disabled={isPending}
							onClick={() => onCancel({ eventId })}
							variant="ghost"
						>
							<X className="mr-2 h-4 w-4" />
							Cancel RSVP
						</Button>
					</>
				)}
				{!currentRsvp && (
					<>
						<Button
							disabled={isPending}
							onClick={() => onRsvp({ eventId, status: "GOING" })}
						>
							<Calendar className="mr-2 h-4 w-4" />
							I&apos;m Going
						</Button>
						<Button
							disabled={isPending}
							onClick={() => onRsvp({ eventId, status: "INTERESTED" })}
							variant="outline"
						>
							<Star className="mr-2 h-4 w-4" />
							Interested
						</Button>
					</>
				)}
			</CardContent>
		</Card>
	);
}

function AttendeeList({
	rsvps,
	label,
	icon: Icon,
}: {
	rsvps: {
		id: string;
		userId: string;
		user: { name: string | null; image: string | null };
	}[];
	label: string;
	icon: React.ComponentType<{ className?: string }>;
}) {
	if (rsvps.length === 0) {
		return null;
	}

	return (
		<Card>
			<CardHeader>
				<CardTitle className="flex items-center gap-2">
					<Icon className="h-4 w-4" />
					{label} ({rsvps.length})
				</CardTitle>
			</CardHeader>
			<CardContent>
				<div className="flex flex-wrap gap-3">
					{rsvps.map((rsvp) => (
						<Link
							className="flex items-center gap-2 rounded-lg border p-2 transition-colors hover:bg-muted"
							href={`/user/${rsvp.userId}`}
							key={rsvp.id}
						>
							<Avatar className="h-8 w-8">
								<AvatarImage src={rsvp.user.image ?? undefined} />
								<AvatarFallback>
									{rsvp.user.name?.charAt(0).toUpperCase()}
								</AvatarFallback>
							</Avatar>
							<span className="font-medium text-sm">{rsvp.user.name}</span>
						</Link>
					))}
				</div>
			</CardContent>
		</Card>
	);
}

interface EventDetailClientProps {
	eventId: string;
}

export function EventDetailClient({ eventId }: EventDetailClientProps) {
	const router = useRouter();
	const { data: session } = authClient.useSession();

	const { data: event, isLoading } = useQuery(
		orpc.event.getById.queryOptions({ input: { eventId } })
	);

	const rsvpMutation = useMutation(
		orpc.event.rsvp.mutationOptions({
			onSuccess: () => {
				toast.success("RSVP updated!");
				invalidateOptimisticQuery(
					orpc.event.getById.queryOptions({ input: { eventId } }).queryKey
				);
			},
			onError: (error) => {
				toast.error(error.message);
			},
		})
	);

	const cancelRsvpMutation = useMutation(
		orpc.event.cancelRsvp.mutationOptions({
			onSuccess: () => {
				toast.success("RSVP cancelled");
				invalidateOptimisticQuery(
					orpc.event.getById.queryOptions({ input: { eventId } }).queryKey
				);
			},
			onError: (error) => {
				toast.error(error.message);
			},
		})
	);

	const deleteMutation = useMutation(
		orpc.event.delete.mutationOptions({
			onSuccess: () => {
				toast.success("Event deleted");
				router.push("/events");
			},
			onError: (error) => {
				toast.error(error.message);
			},
		})
	);

	if (isLoading) {
		return (
			<div className="flex h-full items-center justify-center">
				<div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
			</div>
		);
	}

	if (!event) {
		return (
			<div className="flex h-full flex-col items-center justify-center gap-4">
				<h2 className="font-semibold text-xl">Event not found</h2>
				<Button asChild variant="outline">
					<Link href="/events">Back to Events</Link>
				</Button>
			</div>
		);
	}

	const isHost = session?.user?.id === event.hostId;
	const goingRsvps = event.rsvps.filter((r) => r.status === "GOING");
	const interestedRsvps = event.rsvps.filter((r) => r.status === "INTERESTED");

	return (
		<div className="flex h-full w-full">
			<div className="flex flex-1 flex-col overflow-hidden">
				<header className="relative z-20 border-border border-b-2 bg-card">
					<div className="container mx-auto flex items-center gap-4 px-6 py-3">
						<Button asChild size="icon" variant="ghost">
							<Link href="/events">
								<ArrowLeft className="h-5 w-5" />
							</Link>
						</Button>
						<h1 className="truncate font-bold text-lg">{event.title}</h1>
					</div>
				</header>

				<div className="flex-1 overflow-y-auto">
					<div className="container mx-auto max-w-3xl space-y-6 p-6 pb-20">
						{event.coverImage && (
							<div className="relative overflow-hidden rounded-xl">
								<Image
									alt={event.title}
									className="h-48 w-full object-cover md:h-64"
									height={256}
									src={event.coverImage}
									width={768}
								/>
							</div>
						)}

						<div className="space-y-2">
							<div className="flex items-start justify-between gap-3">
								<h2 className="font-bold text-2xl">{event.title}</h2>
								<EventTypeBadge type={event.eventType} />
							</div>
							{event.description && (
								<p className="text-muted-foreground leading-relaxed">
									{event.description}
								</p>
							)}
						</div>

						<Card>
							<CardContent className="space-y-4 pt-4">
								<div className="flex items-center gap-3">
									<Calendar className="h-5 w-5 shrink-0 text-primary" />
									<div>
										<p className="font-medium">{formatDate(event.eventDate)}</p>
										<p className="text-muted-foreground text-sm">
											{formatTime(event.eventDate)}
										</p>
									</div>
								</div>

								{event.endDate && (
									<div className="flex items-center gap-3">
										<Clock className="h-5 w-5 shrink-0 text-primary" />
										<div>
											<p className="font-medium">
												Ends {formatDate(event.endDate)}
											</p>
											<p className="text-muted-foreground text-sm">
												{formatTime(event.endDate)}
											</p>
										</div>
									</div>
								)}

								{event.location && (
									<div className="flex items-center gap-3">
										<MapPin className="h-5 w-5 shrink-0 text-primary" />
										<p className="font-medium">{event.location}</p>
									</div>
								)}

								<div className="flex items-center gap-3">
									<Users className="h-5 w-5 shrink-0 text-primary" />
									<p className="font-medium">
										{event.goingCount} going
										{event.maxParticipants
											? ` (max ${event.maxParticipants})`
											: ""}
										{event.interestedCount > 0 &&
											` · ${event.interestedCount} interested`}
									</p>
								</div>

								{event.club && (
									<div className="flex items-center gap-3">
										<Star className="h-5 w-5 shrink-0 text-primary" />
										<Link
											className="font-medium text-primary hover:underline"
											href={`/clubs/${event.club.id}`}
										>
											{event.club.name}
										</Link>
									</div>
								)}
							</CardContent>
						</Card>

						{event.host && (
							<Card>
								<CardHeader>
									<CardTitle>Hosted by</CardTitle>
								</CardHeader>
								<CardContent>
									<div className="flex items-center gap-3">
										<Avatar>
											<AvatarImage src={event.host.image ?? undefined} />
											<AvatarFallback>
												{event.host.name?.charAt(0).toUpperCase()}
											</AvatarFallback>
										</Avatar>
										<p className="font-medium">{event.host.name}</p>
									</div>
								</CardContent>
							</Card>
						)}

						{!isHost && session?.user && (
							<RsvpSection
								currentRsvp={
									event.currentUserRsvp
										? { status: event.currentUserRsvp.status }
										: null
								}
								eventId={eventId}
								isPending={
									rsvpMutation.isPending || cancelRsvpMutation.isPending
								}
								onCancel={(args) => cancelRsvpMutation.mutate(args)}
								onRsvp={(args) => rsvpMutation.mutate(args)}
							/>
						)}

						<AttendeeList icon={Users} label="Attendees" rsvps={goingRsvps} />
						<AttendeeList
							icon={Star}
							label="Interested"
							rsvps={interestedRsvps}
						/>

						{isHost && (
							<Card>
								<CardHeader>
									<CardTitle>Host Actions</CardTitle>
									<CardDescription>Manage your event</CardDescription>
								</CardHeader>
								<CardContent className="flex gap-2">
									<Button
										disabled={deleteMutation.isPending}
										onClick={() => deleteMutation.mutate({ eventId })}
										variant="destructive"
									>
										<Trash2 className="mr-2 h-4 w-4" />
										Delete Event
									</Button>
								</CardContent>
							</Card>
						)}
					</div>
				</div>
			</div>
		</div>
	);
}
