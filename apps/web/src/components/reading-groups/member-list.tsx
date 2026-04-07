import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { GroupData } from "./group-content.types";
import { getInitials } from "./group-content.utils";

interface MemberListProps {
	members: GroupData["members"];
}

export function MemberList({ members }: MemberListProps) {
	return (
		<Card className="border-border/40 bg-card/50">
			<CardHeader className="pb-2">
				<div className="flex items-center justify-between">
					<h2 className="font-semibold text-lg">Anggota</h2>
					<span className="text-muted-foreground text-sm">
						{members.length} orang
					</span>
				</div>
			</CardHeader>
			<CardContent>
				<ScrollArea className="h-[300px] pr-4">
					<div className="space-y-3">
						{members.map((member, index) => (
							<div
								className="flex items-center gap-3 rounded-lg bg-muted/30 p-3"
								key={member.id}
							>
								<div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted font-medium text-sm">
									{index + 1}
								</div>
								<Avatar className="h-8 w-8">
									<AvatarImage src={member.user.image ?? undefined} />
									<AvatarFallback>
										{getInitials(member.user.name)}
									</AvatarFallback>
								</Avatar>
								<div className="min-w-0 flex-1">
									<p className="truncate font-medium text-sm">
										{member.user.name ?? "Anonim"}
									</p>
									<Progress className="h-1.5" value={member.progressPercent} />
								</div>
								<span className="shrink-0 font-medium text-sm">
									{Math.round(member.progressPercent)}%
								</span>
							</div>
						))}
					</div>
				</ScrollArea>
			</CardContent>
		</Card>
	);
}
