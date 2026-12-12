import { cacheLife, cacheTag } from 'next/cache';
import type { Tier } from '@/lib/auth/roles';
import { createPublicClient } from '@/lib/supabase/public';
import { tags } from './tags';

export interface Author {
  userId: string;
  displayName: string;
  handle: string;
  tier: Tier;
}

export interface Answer {
  id: string;
  body: string;
  accepted: boolean;
  createdAt: string;
  author: Author | null;
}

export interface Question {
  id: string;
  body: string;
  createdAt: string;
  author: Author | null;
  answers: Answer[];
}

export interface ConditionReport {
  id: string;
  observedOn: string;
  snow: string | null;
  weather: string | null;
  trailStatus: string | null;
  note: string | null;
  author: Author | null;
}

type ProfileRow = { user_id: string; display_name: string; handle: string; tier: Tier } | null;

const toAuthor = (p: ProfileRow): Author | null =>
  p ? { userId: p.user_id, displayName: p.display_name, handle: p.handle, tier: p.tier } : null;

const AUTHOR = 'profiles(user_id, display_name, handle, tier)';

/** Q&A and recent condition reports for a trek. Invalidated by the community server actions. */
export async function getTrekCommunity(trekId: string): Promise<{ questions: Question[]; conditions: ConditionReport[] }> {
  'use cache';
  cacheLife('hours');
  cacheTag(tags.community(trekId));

  const supabase = createPublicClient();
  const [questions, conditions] = await Promise.all([
    supabase
      .from('questions')
      .select(`id, body, created_at, ${AUTHOR}, answers(id, body, accepted, created_at, ${AUTHOR})`)
      .eq('trek_id', trekId)
      .order('created_at', { ascending: false })
      .limit(30),
    supabase
      .from('condition_reports')
      .select(`id, observed_on, snow, weather, trail_status, note, ${AUTHOR}`)
      .eq('trek_id', trekId)
      .order('observed_on', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(5),
  ]);
  if (questions.error) throw new Error(`Loading questions failed: ${questions.error.message}`);
  if (conditions.error) throw new Error(`Loading condition reports failed: ${conditions.error.message}`);

  return {
    questions: questions.data.map((q) => ({
      id: q.id,
      body: q.body,
      createdAt: q.created_at,
      author: toAuthor(q.profiles),
      answers: q.answers
        .map((a) => ({
          id: a.id,
          body: a.body,
          accepted: a.accepted,
          createdAt: a.created_at,
          author: toAuthor(a.profiles),
        }))
        .sort((a, b) => Number(b.accepted) - Number(a.accepted) || a.createdAt.localeCompare(b.createdAt)),
    })),
    conditions: conditions.data.map((c) => ({
      id: c.id,
      observedOn: c.observed_on,
      snow: c.snow,
      weather: c.weather,
      trailStatus: c.trail_status,
      note: c.note,
      author: toAuthor(c.profiles),
    })),
  };
}
