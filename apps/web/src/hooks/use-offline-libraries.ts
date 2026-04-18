import { type UseQueryOptions, useQuery } from "@tanstack/react-query";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect } from "react";
import { db, type OfflineLibrary } from "@/lib/db";
import { orpc } from "@/utils/orpc";

export interface UseOfflineLibrariesOptions {
	city?: string;
	latitude?: number;
	longitude?: number;
	radius?: number;
	limit?: number;
	staleTime?: number;
}

export interface UseOfflineLibrariesReturn {
	libraries: OfflineLibrary[];
	cachedLibraries: OfflineLibrary[];
	isLoading: boolean;
	isFromCache: boolean;
	error: unknown;
	refetch: () => void;
}

function mapToOfflineLibrary(data: {
	id: string;
	name: string;
	type: string;
	address: string;
	city: string;
	latitude: number;
	longitude: number;
	phone?: string | null;
}): OfflineLibrary {
	return {
		id: data.id,
		name: data.name,
		type: data.type,
		address: data.address,
		city: data.city,
		latitude: data.latitude,
		longitude: data.longitude,
		phone: data.phone ?? undefined,
		cachedAt: Date.now(),
	};
}

export function useOfflineLibraries(
	options?: UseOfflineLibrariesOptions,
	queryOptions?: Omit<
		UseQueryOptions<OfflineLibrary[], unknown, OfflineLibrary[]>,
		"queryKey" | "queryFn"
	>
): UseOfflineLibrariesReturn {
	const {
		city,
		latitude,
		longitude,
		radius,
		limit,
		staleTime = 10 * 60 * 1000,
	} = options ?? {};

	const cachedLibraries = useLiveQuery(async () => {
		if (city) {
			return await db.offlineLibraries.where("city").equals(city).toArray();
		}
		return await db.offlineLibraries.toArray();
	}, [city]);

	const hasLocation = latitude !== undefined && longitude !== undefined;

	const serverQuery = useQuery({
		queryKey: [
			"libraries",
			"getNearby",
			{ lat: latitude, lng: longitude, radius, limit },
		],
		queryFn: async (): Promise<OfflineLibrary[]> => {
			if (!hasLocation) {
				return [];
			}
			const data = await orpc.library.getNearby.call({
				lat: latitude,
				lng: longitude,
				radius: radius ?? 50,
				limit: limit ?? 20,
			});
			return data.map(mapToOfflineLibrary);
		},
		enabled: hasLocation,
		networkMode: "offlineFirst",
		staleTime,
		...queryOptions,
	});

	useEffect(() => {
		if (
			serverQuery.isSuccess &&
			serverQuery.data &&
			serverQuery.data.length > 0
		) {
			db.transaction("rw", db.offlineLibraries, async () => {
				await Promise.all(
					serverQuery.data.map((item) => db.offlineLibraries.put(item))
				);
			}).catch(() => {
				// Silently ignore cache errors
			});
		}
	}, [serverQuery.data, serverQuery.isSuccess]);

	const libraries = serverQuery.data ?? cachedLibraries ?? [];
	const isFromCache = !serverQuery.data && (cachedLibraries?.length ?? 0) > 0;
	const isLoading = !cachedLibraries && serverQuery.isLoading;

	return {
		libraries,
		cachedLibraries: cachedLibraries ?? [],
		isLoading,
		isFromCache,
		error: serverQuery.error,
		refetch: () => {
			serverQuery.refetch();
		},
	};
}

export function useNearbyCachedLibraries(
	latitude: number,
	longitude: number,
	radiusKm = 10
): OfflineLibrary[] {
	const libraries = useLiveQuery(async () => {
		const latDelta = radiusKm / 111;
		const lonDelta = radiusKm / (111 * Math.cos((latitude * Math.PI) / 180));

		const nearby = await db.offlineLibraries
			.where("[latitude+longitude]")
			.between(
				[latitude - latDelta, longitude - lonDelta],
				[latitude + latDelta, longitude + lonDelta]
			)
			.toArray();

		return nearby.filter((lib) => {
			const R = 6371;
			const dLat = ((lib.latitude - latitude) * Math.PI) / 180;
			const dLon = ((lib.longitude - longitude) * Math.PI) / 180;
			const a =
				Math.sin(dLat / 2) * Math.sin(dLat / 2) +
				Math.cos((latitude * Math.PI) / 180) *
					Math.cos((lib.latitude * Math.PI) / 180) *
					Math.sin(dLon / 2) *
					Math.sin(dLon / 2);
			const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
			const distance = R * c;
			return distance <= radiusKm;
		});
	}, [latitude, longitude, radiusKm]);

	return libraries ?? [];
}
