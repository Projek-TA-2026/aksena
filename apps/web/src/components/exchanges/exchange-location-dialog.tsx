"use client";

import { MapPinIcon } from "lucide-react";
import { useCallback, useState } from "react";
import { LocationPicker } from "@/components/maps/location-picker";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";

export interface ExchangeLocationData {
	lat: number;
	lng: number;
	address?: string;
	showExactLocation: boolean;
}

interface ExchangeLocationDialogProps {
	value?: ExchangeLocationData | null;
	onChange: (location: ExchangeLocationData) => void;
	trigger?: React.ReactNode;
}

export function ExchangeLocationDialog({
	value,
	onChange,
	trigger,
}: ExchangeLocationDialogProps) {
	const [open, setOpen] = useState(false);
	const [tempLocation, setTempLocation] = useState<{
		lat: number;
		lng: number;
		address?: string;
	} | null>(
		value ? { lat: value.lat, lng: value.lng, address: value.address } : null
	);
	const [tempShowExact, setTempShowExact] = useState(
		value?.showExactLocation ?? false
	);

	const handleLocationChange = useCallback(
		(location: { lat: number; lng: number; address?: string }) => {
			setTempLocation(location);
		},
		[]
	);

	const handlePrivacyToggle = useCallback((showExact: boolean) => {
		setTempShowExact(showExact);
	}, []);

	const handleConfirm = useCallback(() => {
		if (tempLocation) {
			onChange({
				...tempLocation,
				showExactLocation: tempShowExact,
			});
		}
		setOpen(false);
	}, [tempLocation, tempShowExact, onChange]);

	const handleOpenChange = useCallback(
		(newOpen: boolean) => {
			if (newOpen) {
				setTempLocation(
					value
						? { lat: value.lat, lng: value.lng, address: value.address }
						: null
				);
				setTempShowExact(value?.showExactLocation ?? false);
			}
			setOpen(newOpen);
		},
		[value]
	);

	return (
		<Dialog onOpenChange={handleOpenChange} open={open}>
			<DialogTrigger asChild>
				{trigger ?? (
					<Button type="button" variant="outline">
						<MapPinIcon />
						{value ? "Change location" : "Set location"}
					</Button>
				)}
			</DialogTrigger>
			<DialogContent className="max-w-lg">
				<DialogHeader>
					<DialogTitle>Exchange Location</DialogTitle>
					<DialogDescription>
						Set the pickup location for your book exchange. You can choose to
						hide your exact location for privacy.
					</DialogDescription>
				</DialogHeader>

				<div className="py-4">
					<LocationPicker
						onChange={handleLocationChange}
						onPrivacyToggle={handlePrivacyToggle}
						showExactLocation={tempShowExact}
						value={tempLocation}
					/>
				</div>

				<DialogFooter>
					<Button
						onClick={() => setOpen(false)}
						type="button"
						variant="outline"
					>
						Cancel
					</Button>
					<Button
						disabled={!tempLocation}
						onClick={handleConfirm}
						type="button"
					>
						Confirm location
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
