"use client";

import { useQuery } from "@tanstack/react-query";
import { useAtom } from "jotai";
import { MapPin } from "lucide-react";
import { MiniMap, type MiniMapMarker } from "@/components/maps/mini-map";
import { Button } from "@/components/ui/button";
import "@/components/maps/map.css";
import { cn } from "@/lib/utils";
import { rightSidebarCollapsedAtom } from "@/store/sidebar-store";
import { orpc } from "@/utils/orpc";

export function CommunityHotspots() {
	const [isCollapsed] = useAtom(rightSidebarCollapsedAtom);
	const { data: clubs, isLoading } = useQuery(
		orpc.community.getClubs.queryOptions({ input: { limit: 50 } })
	);

	const activeClubsCount = clubs?.filter((club) => !club.isPrivate).length ?? 0;

	const markers: MiniMapMarker[] = (clubs ?? [])
		.filter(
			(club): club is typeof club & { latitude: number; longitude: number } =>
				club.latitude !== null &&
				club.latitude !== undefined &&
				club.longitude !== null &&
				club.longitude !== undefined
		)
		.map((club) => ({
			id: club.id,
			lat: club.latitude,
			lng: club.longitude,
			title: club.name,
			type: "user" as const,
			data: {
				memberCount: club.memberCount,
				category: club.category,
			},
		}));

	const mapCenter: [number, number] =
		markers.length > 0
			? [
					markers.reduce((sum, marker) => sum + marker.lat, 0) / markers.length,
					markers.reduce((sum, marker) => sum + marker.lng, 0) / markers.length,
				]
			: [-6.2088, 106.8456];

	const mapsSearchUrl = new URL("https://www.google.com/maps/search/");
	mapsSearchUrl.searchParams.set("api", "1");
	mapsSearchUrl.searchParams.set("query", `${mapCenter[0]},${mapCenter[1]}`);
	const mapsSearchHref = mapsSearchUrl.toString();

	return (
		<section className="w-full">
			<h3
				className={cn(
					"mb-4 flex items-center gap-2 font-extrabold",
					isCollapsed && "hidden"
				)}
			>
				<MapPin className="h-4 w-4 text-primary" />
				Community Hotspots
			</h3>
			{isCollapsed ? (
				<div className="flex justify-center">
					<Button
						asChild
						className="rounded-xl border-2 shadow-sm"
						size="icon"
						variant="outline"
					>
						<a
							href={mapsSearchHref}
							rel="noopener noreferrer"
							target="_blank"
							title="Open community hotspots in Google Maps"
						>
							<MapPin className="h-4 w-4" />
						</a>
					</Button>
				</div>
			) : (
				<div className="relative aspect-video overflow-hidden rounded-2xl border-2 border-border shadow-md">
					{isLoading ? (
						<div className="flex h-full items-center justify-center bg-muted">
							<span className="font-bold text-muted-foreground text-sm">
								Loading map...
							</span>
						</div>
					) : null}
					{isLoading ? null : (
						<MiniMap
							center={mapCenter}
							className="h-full w-full"
							height="100%"
							markers={markers}
						/>
					)}
					<div className="absolute inset-x-0 bottom-4 flex justify-center">
						<Button
							asChild
							className="h-10 gap-2 rounded-lg border-2 border-border bg-background/90 px-4 font-bold text-foreground shadow-lg backdrop-blur-sm hover:bg-background"
							size="sm"
							variant="secondary"
						>
							<a
								href={mapsSearchHref}
								rel="noopener noreferrer"
								target="_blank"
							>
								<div className="h-2.5 w-2.5 animate-pulse rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]" />
								{activeClubsCount} Active Clubs
							</a>
						</Button>
					</div>
				</div>
			)}
		</section>
	);
}
