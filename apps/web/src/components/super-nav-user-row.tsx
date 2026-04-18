import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { getInitials, getUserAvatarUrl } from "@/lib/image";
import type { ResultRowProps, UserResult } from "./super-nav.types";
import { EnterHint } from "./super-nav-enter-hint";
import { getResultRowClassName } from "./super-nav-row-class-name";

export function UserRow({
	item,
	isSelected,
	onSelect,
	onMouseEnter,
}: ResultRowProps<UserResult>) {
	const avatarUrl = getUserAvatarUrl(item.image);

	return (
		<button
			className={getResultRowClassName(isSelected)}
			data-supernav-item
			onClick={onSelect}
			onMouseEnter={onMouseEnter}
			type="button"
		>
			<Avatar size="sm">
				<AvatarImage alt={item.name} src={avatarUrl} />
				<AvatarFallback>{getInitials(item.name)}</AvatarFallback>
			</Avatar>
			<div className="flex flex-1 flex-col overflow-hidden">
				<span className="truncate font-medium text-xs">{item.name}</span>
				{item.bio && (
					<span className="truncate text-[10px] text-muted-foreground">
						{item.bio}
					</span>
				)}
			</div>
			{isSelected && <EnterHint />}
		</button>
	);
}
