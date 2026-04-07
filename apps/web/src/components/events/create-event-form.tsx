"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { MapPin, X } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import z from "zod";

import { LocationPicker } from "@/components/maps/location-picker";
import type { LocationValue } from "@/components/maps/location-picker.shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { orpc } from "@/utils/orpc";

const createEventSchema = z.object({
	title: z.string().min(1, "Title is required").max(100),
	description: z.string().max(5000).optional(),
	eventType: z.enum(["ONLINE", "OFFLINE", "HYBRID"]),
	location: z.string().max(200).optional(),
	eventDate: z.string().min(1, "Event date is required"),
	endDate: z.string().optional(),
	maxParticipants: z.number().int().min(1).optional(),
});

type CreateEventValues = z.infer<typeof createEventSchema>;

interface CreateEventFormProps {
	onSuccess: () => void;
	onCancel: () => void;
}

export function CreateEventForm({ onSuccess, onCancel }: CreateEventFormProps) {
	const [coordinates, setCoordinates] = useState<{
		lat: number;
		lng: number;
	} | null>(null);
	const [showExactLocation, setShowExactLocation] = useState(true);

	const form = useForm<CreateEventValues>({
		resolver: zodResolver(createEventSchema),
		defaultValues: {
			title: "",
			description: "",
			eventType: "ONLINE",
			location: "",
			eventDate: "",
			endDate: "",
			maxParticipants: undefined,
		},
	});

	const eventType = form.watch("eventType");

	const createMutation = useMutation(
		orpc.event.create.mutationOptions({
			onSuccess: () => {
				toast.success("Event created!");
				onSuccess();
			},
			onError: (error) => {
				toast.error(error.message);
			},
		})
	);

	function onSubmit(values: CreateEventValues) {
		createMutation.mutate({
			title: values.title,
			description: values.description || undefined,
			eventType: values.eventType,
			location: values.location || undefined,
			latitude: coordinates?.lat,
			longitude: coordinates?.lng,
			eventDate: new Date(values.eventDate),
			endDate: values.endDate ? new Date(values.endDate) : undefined,
			maxParticipants: values.maxParticipants || undefined,
		});
	}

	const showLocationFields = eventType === "OFFLINE" || eventType === "HYBRID";

	return (
		<Card className="border-2 border-primary/20">
			<CardHeader>
				<div className="flex items-center justify-between">
					<CardTitle className="flex items-center gap-2 font-bold text-lg">
						<MapPin className="h-5 w-5 text-primary" />
						Create New Event
					</CardTitle>
					<Button onClick={onCancel} size="icon" variant="ghost">
						<X className="h-4 w-4" />
					</Button>
				</div>
			</CardHeader>
			<CardContent>
				<Form {...form}>
					<form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
						<FormField
							control={form.control}
							name="title"
							render={({ field }) => (
								<FormItem>
									<FormLabel>Event Title</FormLabel>
									<FormControl>
										<Input placeholder="Enter event title..." {...field} />
									</FormControl>
									<FormMessage />
								</FormItem>
							)}
						/>

						<FormField
							control={form.control}
							name="description"
							render={({ field }) => (
								<FormItem>
									<FormLabel>Description</FormLabel>
									<FormControl>
										<Textarea
											placeholder="Describe your event..."
											rows={3}
											{...field}
										/>
									</FormControl>
									<FormMessage />
								</FormItem>
							)}
						/>

						<FormField
							control={form.control}
							name="eventType"
							render={({ field }) => (
								<FormItem>
									<FormLabel>Event Type</FormLabel>
									<Select
										defaultValue={field.value}
										onValueChange={field.onChange}
									>
										<FormControl>
											<SelectTrigger>
												<SelectValue placeholder="Select event type" />
											</SelectTrigger>
										</FormControl>
										<SelectContent>
											<SelectItem value="ONLINE">Online</SelectItem>
											<SelectItem value="OFFLINE">Offline</SelectItem>
											<SelectItem value="HYBRID">Hybrid</SelectItem>
										</SelectContent>
									</Select>
									<FormMessage />
								</FormItem>
							)}
						/>

						{showLocationFields && (
							<>
								<FormField
									control={form.control}
									name="location"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Location Name</FormLabel>
											<FormControl>
												<Input
													placeholder="e.g. Jakarta Convention Center"
													{...field}
												/>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>

								<div className="space-y-2">
									<FormLabel>Pick Location on Map</FormLabel>
									<LocationPicker
										center={[-6.2088, 106.8456]}
										onChange={(loc: LocationValue) => {
											setCoordinates({ lat: loc.lat, lng: loc.lng });
										}}
										onPrivacyToggle={setShowExactLocation}
										showExactLocation={showExactLocation}
										value={
											coordinates
												? {
														lat: coordinates.lat,
														lng: coordinates.lng,
													}
												: null
										}
									/>
								</div>
							</>
						)}

						<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
							<FormField
								control={form.control}
								name="eventDate"
								render={({ field }) => (
									<FormItem>
										<FormLabel>Start Date & Time</FormLabel>
										<FormControl>
											<Input type="datetime-local" {...field} />
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>

							<FormField
								control={form.control}
								name="endDate"
								render={({ field }) => (
									<FormItem>
										<FormLabel>End Date & Time</FormLabel>
										<FormControl>
											<Input type="datetime-local" {...field} />
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>
						</div>

						<FormField
							control={form.control}
							name="maxParticipants"
							render={({ field }) => (
								<FormItem>
									<FormLabel>Max Participants (optional)</FormLabel>
									<FormControl>
										<Input
											max={10_000}
											min={1}
											placeholder="Leave empty for unlimited"
											type="number"
											{...field}
										/>
									</FormControl>
									<FormMessage />
								</FormItem>
							)}
						/>

						<div className="flex justify-end gap-2 pt-2">
							<Button onClick={onCancel} type="button" variant="outline">
								Cancel
							</Button>
							<Button disabled={createMutation.isPending} type="submit">
								{createMutation.isPending ? "Creating..." : "Create Event"}
							</Button>
						</div>
					</form>
				</Form>
			</CardContent>
		</Card>
	);
}
