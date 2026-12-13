'use client';

import Link from 'next/link';
import { BookOpen, ClipboardCheck, IdCard, LogOut, ShieldCheck, Store, Ticket, UserRound } from 'lucide-react';
import { signOut } from '@/app/auth/actions';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { Tier } from '@/lib/auth/roles';
import { t } from '@/lib/i18n';

interface Props {
  displayName: string;
  handle: string;
  avatarUrl: string | null;
  tier: Tier;
  showOperator: boolean;
  showAdmin: boolean;
  showReview: boolean;
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');
}

export function UserMenuDropdown({ displayName, handle, avatarUrl, tier, showOperator, showAdmin, showReview }: Props) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-9 gap-2 px-2">
          <Avatar className="size-7" aria-hidden="true">
            {avatarUrl ? <AvatarImage src={avatarUrl} alt="" /> : null}
            <AvatarFallback className="bg-secondary text-xs">{initials(displayName)}</AvatarFallback>
          </Avatar>
          <span className="sr-only">{t('nav.userMenu', { name: displayName })}</span>
          <span className="hidden max-w-40 truncate text-sm sm:inline" aria-hidden="true">
            {displayName}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="flex flex-col">
          <span className="truncate">{displayName}</span>
          <span className="text-xs font-normal text-muted-foreground">{t(`tiers.${tier}`)}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/account">
            <UserRound aria-hidden="true" />
            {t('nav.account')}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/account/bookings">
            <Ticket aria-hidden="true" />
            {t('nav.bookings')}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/account/logbook">
            <BookOpen aria-hidden="true" />
            {t('nav.logbook')}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={`/u/${handle}`}>
            <IdCard aria-hidden="true" />
            {t('nav.publicProfile')}
          </Link>
        </DropdownMenuItem>
        {showOperator ? (
          <DropdownMenuItem asChild>
            <Link href="/operator">
              <Store aria-hidden="true" />
              {t('nav.operator')}
            </Link>
          </DropdownMenuItem>
        ) : null}
        {showReview ? (
          <DropdownMenuItem asChild>
            <Link href="/admin/revisions">
              <ClipboardCheck aria-hidden="true" />
              {t('review.reviewEdits')}
            </Link>
          </DropdownMenuItem>
        ) : null}
        {showAdmin ? (
          <DropdownMenuItem asChild>
            <Link href="/admin">
              <ShieldCheck aria-hidden="true" />
              {t('nav.admin')}
            </Link>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <form action={signOut}>
          <DropdownMenuItem asChild>
            <button type="submit" className="w-full">
              <LogOut aria-hidden="true" />
              {t('nav.signOut')}
            </button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
