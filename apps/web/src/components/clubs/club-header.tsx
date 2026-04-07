import { Lock, MapPin, Plus, Users } from "lucide-react";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ClubData } from "./club-content.types";

export function ClubHeader({
	club,
	isMember,
	isProcessing,
	onJoinLeave,
	onCreatePost,
}: {
	club: ClubData;
	isMember: boolean;
	isProcessing: boolean;
	onJoinLeave: () => void;
	onCreatePost: () => void;
}) {
	const memberCount = club._count?.members ?? club.memberCount;

	let buttonText = "Gabung";
	if (isProcessing) {
		buttonText = "Memproses...";
	} else if (isMember) {
		buttonText = "Keluar";
	}

	return (
		<div className="flex flex-col gap-6 md:flex-row md:items-start">
			<div className="relative h-32 w-32 shrink-0 overflow-hidden rounded-xl bg-gray-800 ring-1 ring-white/10">
				{club.image ? (
					<Image
						alt={club.name}
						className="object-cover"
						fill
						src={club.image}
					/>
				) : (
					<div className="flex h-full w-full items-center justify-center">
						<Users className="h-12 w-12 text-gray-600" />
					</div>
				)}
			</div>
			<div className="flex-1 space-y-3">
				<div className="flex flex-wrap items-center gap-2">
					<h1 className="font-bold text-2xl text-white md:text-3xl">
						{club.name}
					</h1>
					<div className="flex gap-2">
						{club.category && (
							<Badge variant="secondary">{club.category}</Badge>
						)}
						{club.isPrivate && (
							<Badge className="bg-gray-700 text-gray-300" variant="outline">
								<Lock className="mr-1 h-3 w-3" />
								Private
							</Badge>
						)}
					</div>
				</div>
				<div className="flex items-center gap-4 text-gray-400 text-sm">
					<span className="flex items-center gap-1">
						<Users className="h-4 w-4" />
						{memberCount} anggota
					</span>
					{club.location && (
						<span className="flex items-center gap-1">
							<MapPin className="h-4 w-4" />
							{club.location}
						</span>
					)}
				</div>
				{club.description && (
					<p className="max-w-xl text-gray-300 text-sm leading-relaxed">
						{club.description}
					</p>
				)}
				<div className="flex gap-3 pt-2">
					<Button
						className={cn(
							isMember
								? "border-white/10 bg-transparent text-gray-400 hover:bg-white/5 hover:text-white"
								: "bg-teal-500 font-bold text-black hover:bg-teal-400"
						)}
						disabled={isProcessing}
						onClick={onJoinLeave}
						variant={isMember ? "outline" : "default"}
					>
						{buttonText}
					</Button>
					{isMember && (
						<Button onClick={onCreatePost} type="button" variant="outline">
							<Plus className="mr-1.5 h-4 w-4" />
							Buat Post
						</Button>
					)}
				</div>
			</div>
		</div>
	);
}
