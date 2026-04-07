"use client";

import { useAtom } from "jotai";
import { Calendar, CalendarDays } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { rightSidebarCollapsedAtom } from "@/store/sidebar-store";

interface ReadingGroup {
	id: string;
	name: string;
	book: {
		title: string;
	};
	startDate: Date;
	endDate: Date | null;
	status: string;
}

interface MeetingSchedulesProps {
	groups: ReadingGroup[];
}

function formatMeetingTime(date: Date): string {
	const meetingDate = new Date(date);
	const now = new Date();
	const diffDays = Math.floor(
		(meetingDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
	);

	if (diffDays === 0) {
		return "Today";
	}
	if (diffDays === 1) {
		return "Tomorrow";
	}
	if (diffDays < 7) {
		return meetingDate.toLocaleDateString("en-US", {
			weekday: "short",
			hour: "2-digit",
			minute: "2-digit",
		});
	}
	return meetingDate.toLocaleDateString("en-US", {
		month: "short",
		day: "numeric",
	});
}

export function MeetingSchedules({ groups }: MeetingSchedulesProps) {
	const [isCollapsed] = useAtom(rightSidebarCollapsedAtom);

	if (groups.length === 0) {
		return null;
	}

	const upcomingMeetings = groups
		.filter((group) => group.status === "ACTIVE")
		.slice(0, 2)
		.map((group, index) => ({
			id: group.id,
			href: `/reading-groups/${group.id}` as const,
			title: group.name,
			time: formatMeetingTime(group.startDate),
			location: `Reading: ${group.book.title}`,
			active: index === 0,
		}));

	return (
		<section className="w-full">
			<h3
				className={cn(
					"mb-4 flex items-center gap-2 font-extrabold transition-all",
					isCollapsed ? "hidden scale-0" : "block scale-100"
				)}
			>
				<CalendarDays className="h-4 w-4 text-blue-500" />
				Meeting Schedules
			</h3>

			<div className={cn("relative space-y-4", isCollapsed && "space-y-6")}>
				{!isCollapsed && (
					<div className="absolute top-2 bottom-2 left-[7px] w-0.5 bg-border" />
				)}

				{upcomingMeetings.map((meeting) => (
					<div className="relative" key={meeting.id}>
						{isCollapsed ? (
							<Link
								className="mx-auto flex h-8 w-8 items-center justify-center rounded-xl border-2 border-border bg-accent text-accent-foreground shadow-sm transition-colors hover:border-blue-500/50"
								href={meeting.href}
								title={meeting.title}
							>
								<Calendar className="h-4 w-4" />
							</Link>
						) : (
							<div className="flex gap-4">
								<div
									className={cn(
										"relative z-10 mt-1.5 h-3.5 w-3.5 rounded-full border-2",
										meeting.active
											? "border-blue-500 bg-blue-500 shadow-[0_0_0_2px_rgba(59,130,246,0.3)]"
											: "border-muted-foreground bg-background"
									)}
								/>

								<Link
									className={cn(
										"flex-1 cursor-pointer rounded-xl border-2 p-3 transition-colors",
										meeting.active
											? "border-blue-500 bg-blue-500/10 shadow-sm"
											: "border-border bg-card shadow-sm hover:border-blue-500/50"
									)}
									href={meeting.href}
								>
									<div
										className={cn(
											"mb-1 font-extrabold text-[10px] uppercase tracking-wider",
											meeting.active ? "text-blue-500" : "text-muted-foreground"
										)}
									>
										{meeting.time}
									</div>
									<h4 className="line-clamp-1 font-extrabold text-sm">
										{meeting.title}
									</h4>
									<p className="mt-1 line-clamp-1 font-medium text-muted-foreground text-xs">
										{meeting.location}
									</p>
								</Link>
							</div>
						)}
					</div>
				))}
			</div>

			<Button
				asChild
				className={cn(
					"mt-4 w-full rounded-xl border-2 font-bold shadow-sm",
					isCollapsed && "hidden"
				)}
				variant="outline"
			>
				<Link href="/events">View Calendar</Link>
			</Button>
		</section>
	);
}
