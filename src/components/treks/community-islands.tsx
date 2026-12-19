// Small per-user pieces of the otherwise static trek page. Each reads the session, so each
// renders inside its own <Suspense> boundary and streams in after the cached content.
import Link from 'next/link';
import { Bookmark, PencilLine } from 'lucide-react';
import { acceptAnswer } from '@/app/treks/actions';
import { Button } from '@/components/ui/button';
import { isStaff, tierAtLeast } from '@/lib/auth/roles';
import { getCurrentUser } from '@/lib/auth/session';
import { t } from '@/lib/i18n';
import { createClient } from '@/lib/supabase/server';
import { AnswerForm, AskQuestionForm, ConditionReportForm, SaveTrekButton, SubmitButton } from './community-forms';

// Sign-in links carry rel="nofollow": /login is noindex and blocked in robots.txt, so crawlers
// following them only fill Search Console with "blocked" URLs.
const loginHref = (slug: string, anchor: string) => `/login?next=${encodeURIComponent(`/treks/${slug}#${anchor}`)}`;

const todayIso = () => new Date().toISOString().slice(0, 10);

export async function SaveTrekIsland({ trekId, slug }: { trekId: string; slug: string }) {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Button asChild size="sm" variant="outline">
        <Link href={loginHref(slug, 'top')} rel="nofollow">
          <Bookmark aria-hidden="true" />
          {t('trekPage.signInToSave')}
        </Link>
      </Button>
    );
  }
  const supabase = await createClient();
  const { data } = await supabase
    .from('saved_treks')
    .select('trek_id')
    .eq('user_id', user.id)
    .eq('trek_id', trekId)
    .maybeSingle();
  return <SaveTrekButton trekId={trekId} saved={Boolean(data)} />;
}

function SignInPrompt({ slug, anchor }: { slug: string; anchor: string }) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-card border border-dashed p-5 text-sm text-muted-foreground">
      <span>{t('community.signInToAsk')}</span>
      <Link href={loginHref(slug, anchor)} rel="nofollow" className="font-medium text-primary underline-offset-4 hover:underline">
        {t('nav.signIn')}
      </Link>
    </p>
  );
}

export async function AskQuestionIsland({ trekId, slug }: { trekId: string; slug: string }) {
  const user = await getCurrentUser();
  return user ? <AskQuestionForm trekId={trekId} /> : <SignInPrompt slug={slug} anchor="questions" />;
}

export async function ReportConditionsIsland({ trekId, slug }: { trekId: string; slug: string }) {
  const user = await getCurrentUser();
  return user ? (
    <ConditionReportForm trekId={trekId} defaultDate={todayIso()} />
  ) : (
    <SignInPrompt slug={slug} anchor="conditions" />
  );
}

export async function AnswerIsland({ questionId, slug }: { questionId: string; slug: string }) {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Link
        href={loginHref(slug, 'questions')}
        rel="nofollow"
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        {t('community.signInToAnswer')}
      </Link>
    );
  }
  return <AnswerForm questionId={questionId} />;
}

/** Shown to the question's author, trail experts and moderators. The database enforces the same rule. */
export async function AcceptAnswerIsland({ answerId, questionAuthorId }: { answerId: string; questionAuthorId: string | null }) {
  const user = await getCurrentUser();
  const allowed =
    user && (user.id === questionAuthorId || isStaff(user.roles) || tierAtLeast(user.profile.tier, 'trail_expert'));
  if (!allowed) return null;
  return (
    <form action={acceptAnswer}>
      <input type="hidden" name="answerId" value={answerId} />
      <SubmitButton size="xs" variant="ghost" pendingLabel={t('community.posting')}>
        {t('community.accept')}
      </SubmitButton>
    </form>
  );
}

/** Verified Trekkers and above can propose edits; everyone else sees nothing. */
export async function SuggestEditIsland({ slug }: { slug: string }) {
  const user = await getCurrentUser();
  if (!user || !tierAtLeast(user.profile.tier, 'verified_trekker')) return null;
  return (
    <Button asChild size="sm" variant="ghost">
      <Link href={`/treks/${slug}/edit`}>
        <PencilLine aria-hidden="true" />
        {t('contribute.suggestEdit')}
      </Link>
    </Button>
  );
}
