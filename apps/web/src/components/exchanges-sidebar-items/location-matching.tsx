"use client";

import { useQuery } from "@tanstack/react-query";
import { useAtom } from "jotai";
import { MapPin, Navigation } from "lucide-react";
import { LocationPermissionDialog } from "@/components/location-permission-dialog";
import { MiniMap, type MiniMapMarker } from "@/components/maps/mini-map";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import "@/components/maps/map.css";
import { useGeolocation, useLocationPermissionDialog } from "@/hooks";
import { cn } from "@/lib/utils";
import { rightSidebarCollapsedAtom } from "@/store/sidebar-store";
import { orpc } from "@/utils/orpc";

const JAKARTA_CENTER: [number, number] = [-6.2088, 106.8456];

export function LocationMatching() {
	const [isCollapsed] = useAtom(rightSidebarCollapsedAtom);
	const {
		loading: isLoadingLocation,
		latitude,
		longitude,
		error: locationError,
		permissionState,
		requestPermission,
		isSupported,
	} = useGeolocation();

	const userLocation: [number, number] | null =
		latitude != null && longitude != null ? [latitude, longitude] : null;

	const {
		showPermissionDialog,
		setShowPermissionDialog,
		handleAllowLocation,
		handleDenyLocation,
	} = useLocationPermissionDialog({
		source: "LocationMatching",
		isSupported,
		permissionState,
		requestPermission,
		closeOnAllow: true,
	});

	const { data: exchanges, isLoading: isLoadingExchanges } = useQuery(
		orpc.exchange.getNearby.queryOptions({
			input: {
				lat: userLocation?.[0] ?? JAKARTA_CENTER[0],
				lng: userLocation?.[1] ?? JAKARTA_CENTER[1],
				radius: 50,
				limit: 20,
			},
		})
	);

	const markers: MiniMapMarker[] =
		exchanges
			?.filter(
				(ex): ex is typeof ex & { latitude: number; longitude: number } =>
					typeof ex.latitude === "number" && typeof ex.longitude === "number"
			)
			.map((ex) => ({
				id: ex.id,
				lat: ex.latitude,
				lng: ex.longitude,
				title: ex.title,
				type: "exchange" as const,
			})) ?? [];

	const isLoading = isLoadingLocation || isLoadingExchanges;
	const exchangeCount = markers.length;
	const errorMessage = locationError?.message ?? null;

	return (
		<section className="w-full">
			<LocationPermissionDialog
				onAllow={handleAllowLocation}
				onDeny={handleDenyLocation}
				onOpenChange={setShowPermissionDialog}
				open={showPermissionDialog}
			/>
			<div
				className={cn(
					"mb-4 flex items-center justify-between",
					isCollapsed && "hidden"
				)}
			>
				<h3 className="flex items-center gap-2 font-extrabold">
					<Navigation className="h-4 w-4 text-accent" />
					Location Matching
				</h3>
				<Button
					className="h-auto p-0 font-bold text-primary text-xs"
					variant="link"
				>
					View Map
				</Button>
			</div>

			{isCollapsed ? (
				<div className="mt-4 flex justify-center">
					<Button
						className="rounded-xl border-2 border-border bg-card shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)] transition-all hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,0.15)]"
						size="icon"
						variant="ghost"
					>
						<MapPin className="h-5 w-5" />
					</Button>
				</div>
			) : (
				<div className="space-y-2">
					<div className="relative aspect-video w-full overflow-hidden rounded-xl border-2 border-border shadow-[3px_3px_0px_0px_rgba(0,0,0,0.1)]">
						{isLoading ? (
							<div className="flex h-full items-center justify-center bg-muted">
								<span className="font-medium text-muted-foreground text-sm">
									Loading map...
								</span>
							</div>
						) : null}
						{!isLoading && errorMessage && markers.length === 0 ? (
							<div className="flex h-full items-center justify-center bg-muted">
								<span className="font-medium text-muted-foreground text-sm">
									{errorMessage}
								</span>
							</div>
						) : null}
						{!isLoading && (markers.length > 0 || !errorMessage) ? (
							<MiniMap
								center={userLocation ?? JAKARTA_CENTER}
								className="h-full w-full"
								height="100%"
								markers={markers}
							/>
						) : null}
						<div className="absolute inset-0 flex items-center justify-center">
							<Badge className="gap-1.5 rounded-lg border-2 border-border bg-card/95 px-3 py-1.5 font-bold text-foreground text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,0.1)] backdrop-blur-sm">
								<MapPin className="h-3 w-3 text-primary" />
								{exchangeCount} Exchange Points
							</Badge>
						</div>
					</div>
					<p className="font-medium text-[10px] text-muted-foreground">
						Safe exchange zones at verified libraries.
					</p>
				</div>
			)}
		</section>
	);
}
