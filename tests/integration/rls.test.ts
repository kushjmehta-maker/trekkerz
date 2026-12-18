// Row Level Security checks against the live Supabase project, signed in as each seeded role.
// Run with `npm run test:db` after `npm run db:seed`. Every test cleans up what it creates.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Database } from '@/lib/supabase/database.types';
import { seedId } from '../../supabase/seed/lib.mts';

type Client = SupabaseClient<Database>;
type UserKey = 'member' | 'trekker' | 'verified' | 'operator' | 'moderator' | 'admin';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const password = process.env.SEED_USER_PASSWORD!;

const uid = (user: UserKey) => seedId(`user:${user}`);
const newClient = (): Client =>
  createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

const anon = newClient();
// The server's secret-key client, used where only the app's server may call a function (clicks).
const secret = process.env.SUPABASE_SECRET_KEY;
const service = secret ? createClient<Database>(url, secret, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
const clients = {} as Record<UserKey, Client>;

beforeAll(async () => {
  if (!url || !key || !password) throw new Error('Supabase env vars and SEED_USER_PASSWORD are required.');
  for (const user of ['member', 'trekker', 'verified', 'operator', 'moderator', 'admin'] as const) {
    const client = newClient();
    const { error } = await client.auth.signInWithPassword({ email: `${user}@trekkerz.test`, password });
    if (error) throw new Error(`Sign-in as ${user} failed: ${error.message}. Run npm run db:seed.`);
    clients[user] = client;
  }
});

afterAll(async () => {
  await Promise.all(Object.values(clients).map((c) => c.auth.signOut()));
});

describe('anonymous visitors', () => {
  it('read published content and safety disclosures', async () => {
    const treks = await anon.from('treks').select('id, status');
    expect(treks.error).toBeNull();
    expect(treks.data!.length).toBeGreaterThanOrEqual(12);
    expect(treks.data!.every((t) => t.status === 'published')).toBe(true);

    const safety = await anon.from('operator_safety').select('operator_id');
    expect(safety.data!.length).toBeGreaterThanOrEqual(4);
  });

  it('cannot see private tables or write anything', async () => {
    for (const table of ['bookings', 'user_roles', 'audit_log', 'saved_treks'] as const) {
      const { data, error } = await anon.from(table).select('*').limit(1);
      expect(error, table).toBeNull();
      expect(data, table).toEqual([]);
    }
    const insert = await anon.from('regions').insert({ country_code: 'NP', name: 'Nepal', slug: 'rls-test-nepal' });
    expect(insert.error).not.toBeNull();
  });
});

describe('profiles and roles', () => {
  it('lets a member edit their own profile but not their tier', async () => {
    const own = await clients.member
      .from('profiles')
      .update({ bio: 'RLS test bio' })
      .eq('user_id', uid('member'))
      .select('bio');
    expect(own.error).toBeNull();
    expect(own.data).toEqual([{ bio: 'RLS test bio' }]);
    await clients.member.from('profiles').update({ bio: null }).eq('user_id', uid('member'));

    const tier = await clients.member.from('profiles').update({ tier: 'trail_expert' }).eq('user_id', uid('member'));
    expect(tier.error?.code).toBe('42501');
  });

  it("does not let a member edit someone else's profile", async () => {
    const other = await clients.member
      .from('profiles')
      .update({ bio: 'hijacked' })
      .eq('user_id', uid('trekker'))
      .select('user_id');
    expect(other.data).toEqual([]);
  });

  it('does not let a member grant themselves a staff role', async () => {
    const { error } = await clients.member.from('user_roles').insert({ user_id: uid('member'), role: 'admin' });
    expect(error).not.toBeNull();
  });
});

describe('treks', () => {
  it('lets a verified trekker start a private draft, but not a member or a self-published page', async () => {
    const slug = `rls-test-${Date.now()}`;
    const regionId = seedId('region:uttarakhand');
    const draft = { region_id: regionId, slug, name: 'RLS test trek', difficulty: 1, created_by: uid('verified') };

    const byMember = await clients.member
      .from('treks')
      .insert({ ...draft, created_by: uid('member'), slug: `${slug}-m` });
    expect(byMember.error).not.toBeNull();

    const published = await clients.verified
      .from('treks')
      .insert({ ...draft, slug: `${slug}-p`, status: 'published' });
    expect(published.error).not.toBeNull();

    const created = await clients.verified.from('treks').insert(draft).select('id').single();
    expect(created.error).toBeNull();
    try {
      const anonView = await anon.from('treks').select('id').eq('slug', slug);
      expect(anonView.data).toEqual([]);
    } finally {
      const removed = await clients.admin.from('treks').delete().eq('id', created.data!.id).select('id');
      expect(removed.data).toHaveLength(1);
    }
  });
});

describe('verification and reviews', () => {
  const pendingLog = seedId('log:trekker-beaskund');

  it('computes is_verified itself and ignores client input', async () => {
    const review = await clients.trekker
      .from('reviews')
      .insert({
        user_id: uid('trekker'),
        trek_id: seedId('trek:beas-kund'),
        trek_log_id: pendingLog,
        rating_overall: 5,
        is_verified: true,
      })
      .select('id, is_verified, trekked_on')
      .single();
    expect(review.error).toBeNull();
    expect(review.data!.is_verified).toBe(false);
    expect(review.data!.trekked_on).toBe('2026-05-16');
    await clients.trekker.from('reviews').delete().eq('id', review.data!.id);
  });

  it('lets moderators verify logs, never the owner, and locks verified logs', async () => {
    const self = await clients.trekker.from('trek_logs').update({ verification_status: 'verified' }).eq('id', pendingLog);
    expect(self.error?.code).toBe('42501');

    const verified = await clients.moderator
      .from('trek_logs')
      .update({ verification_status: 'verified' })
      .eq('id', pendingLog)
      .select('verification_status, verified_by')
      .single();
    expect(verified.error).toBeNull();
    expect(verified.data).toEqual({ verification_status: 'verified', verified_by: uid('moderator') });

    try {
      const edit = await clients.trekker.from('trek_logs').update({ end_date: '2026-05-20' }).eq('id', pendingLog);
      expect(edit.error?.code).toBe('42501');

      const audit = await clients.moderator
        .from('audit_log')
        .select('actor_id, action')
        .eq('entity', 'trek_logs')
        .eq('entity_id', pendingLog)
        .order('id', { ascending: false })
        .limit(1)
        .single();
      expect(audit.data).toEqual({ actor_id: uid('moderator'), action: 'update' });
    } finally {
      const reset = await clients.moderator
        .from('trek_logs')
        .update({ verification_status: 'pending' })
        .eq('id', pendingLog)
        .select('verified_by')
        .single();
      expect(reset.data).toEqual({ verified_by: null });
    }
  });
});

describe('operators', () => {
  const ridgeline = seedId('operator:ridgeline-trek-co');
  const bugyal = seedId('operator:bugyal-trails');

  it("lets an operator admin edit only their own operator's safety disclosure", async () => {
    const current = await anon.from('operator_safety').select('max_batch_size').eq('operator_id', ridgeline).single();
    const own = await clients.operator
      .from('operator_safety')
      .update({ max_batch_size: current.data!.max_batch_size })
      .eq('operator_id', ridgeline)
      .select('operator_id');
    expect(own.data).toHaveLength(1);

    const other = await clients.operator
      .from('operator_safety')
      .update({ max_batch_size: 99 })
      .eq('operator_id', bugyal)
      .select('operator_id');
    expect(other.data).toEqual([]);
  });

  it('does not let operators verify themselves or touch ratings', async () => {
    const verify = await clients.operator.from('operators').update({ verified: false }).eq('id', ridgeline);
    expect(verify.error?.code).toBe('42501');
    const rating = await clients.operator.from('operators').update({ rating_cache: 5 }).eq('id', ridgeline);
    expect(rating.error?.code).toBe('42501');
  });

  it('hides bookings from other users, other operators and the public', async () => {
    const own = await clients.member.from('bookings').select('user_id');
    expect(own.data!.length).toBeGreaterThan(0);
    expect(own.data!.every((b) => b.user_id === uid('member'))).toBe(true);
    expect((await clients.trekker.from('bookings').select('id').eq('id', seedId('booking:member-b0'))).data).toEqual([]);
    expect((await anon.from('bookings').select('id')).data).toEqual([]);
    const operatorView = await clients.operator.from('bookings').select('batches(operator_id)');
    expect(operatorView.data!.every((b) => b.batches?.operator_id === ridgeline)).toBe(true);
  });
});

describe('storage', () => {
  it('only lets verified trekkers upload GPX, and only into their own folder', async () => {
    const gpx = new Blob(['<gpx/>'], { type: 'application/gpx+xml' });

    const member = await clients.member.storage.from('gpx').upload(`${uid('member')}/rls-test.gpx`, gpx);
    expect(member.error).not.toBeNull();

    const foreign = await clients.verified.storage.from('gpx').upload(`${uid('member')}/rls-test.gpx`, gpx);
    expect(foreign.error).not.toBeNull();
  });

  it('keeps evidence private to the owner and moderators', async () => {
    const path = `${uid('trekker')}/rls-test-${Date.now()}.pdf`;
    const upload = await clients.trekker.storage
      .from('evidence')
      .upload(path, new Blob(['%PDF-1.4 test'], { type: 'application/pdf' }));
    expect(upload.error).toBeNull();

    try {
      const byMember = await clients.member.storage.from('evidence').download(path);
      expect(byMember.error).not.toBeNull();

      const byModerator = await clients.moderator.storage.from('evidence').download(path);
      expect(byModerator.error).toBeNull();
    } finally {
      await clients.trekker.storage.from('evidence').remove([path]);
    }
  });
});

describe('community', () => {
  const kedarkantha = seedId('trek:kedarkantha');
  const expertAnswer = seedId('answer:a-kedarkantha-first-2');

  it('lets signed-in users post as themselves only, and never anonymously', async () => {
    const anonymous = await anon.from('questions').insert({ trek_id: kedarkantha, user_id: uid('member'), body: 'RLS test anonymous?' });
    expect(anonymous.error).not.toBeNull();

    const impersonated = await clients.member
      .from('questions')
      .insert({ trek_id: kedarkantha, user_id: uid('trekker'), body: 'RLS test impersonation?' });
    expect(impersonated.error).not.toBeNull();

    const own = await clients.member
      .from('questions')
      .insert({ trek_id: kedarkantha, user_id: uid('member'), body: 'RLS test own question?' })
      .select('id')
      .single();
    expect(own.error).toBeNull();
    await clients.member.from('questions').delete().eq('id', own.data!.id);
  });

  it("only lets the question's author (or a trail expert) accept an answer", async () => {
    // RLS hides rows a user may not update, so the update silently matches nothing.
    const byOther = await clients.trekker.from('answers').update({ accepted: true }).eq('id', expertAnswer).select('id');
    expect(byOther.data).toEqual([]);
    expect((await anon.from('answers').select('accepted').eq('id', expertAnswer).single()).data).toEqual({ accepted: false });

    const byAuthor = await clients.member
      .from('answers')
      .update({ accepted: true })
      .eq('id', expertAnswer)
      .select('accepted')
      .single();
    expect(byAuthor.data).toEqual({ accepted: true });
    await clients.member.from('answers').update({ accepted: false }).eq('id', expertAnswer);
  });

  it("does not let users edit other people's answers", async () => {
    const byVerified = await clients.verified
      .from('answers')
      .update({ body: 'Rewritten by someone else' })
      .eq('id', expertAnswer)
      .select('id');
    expect(byVerified.data).toEqual([]);

    // The question's author may accept answers but not rewrite them (guard_answer trigger).
    const byAuthor = await clients.member.from('answers').update({ body: 'Rewritten by the asker' }).eq('id', expertAnswer);
    expect(byAuthor.error?.code).toBe('42501');

    const unchanged = await anon.from('answers').select('body').eq('id', expertAnswer).single();
    expect(unchanged.data!.body).toContain('turnaround time');
  });

  it('keeps saved treks private to their owner', async () => {
    const saved = await clients.trekker.from('saved_treks').insert({ user_id: uid('trekker'), trek_id: kedarkantha });
    expect(saved.error).toBeNull();
    try {
      expect((await clients.member.from('saved_treks').select('trek_id').eq('user_id', uid('trekker'))).data).toEqual([]);
      expect((await anon.from('saved_treks').select('trek_id')).data).toEqual([]);
    } finally {
      await clients.trekker.from('saved_treks').delete().eq('user_id', uid('trekker')).eq('trek_id', kedarkantha);
    }
  });
});

describe('contributions and tiers', () => {
  const kedarkantha = seedId('trek:kedarkantha');
  const expertClient = () => clients.admin; // re-assigned below once signed in
  void expertClient;

  async function signIn(user: string) {
    const client = newClient();
    const { error } = await client.auth.signInWithPassword({ email: `${user}@trekkerz.test`, password });
    if (error) throw error;
    return client;
  }

  it('applies an approved edit, and never lets editors review their own work', async () => {
    const expert = await signIn('expert');
    const before = await anon.from('treks').select('network_text').eq('id', kedarkantha).single();

    const byMember = await clients.member
      .from('trek_revisions')
      .insert({ trek_id: kedarkantha, editor_id: uid('member'), diff: { fields: { network_text: 'x' } } });
    expect(byMember.error).not.toBeNull();

    const proposed = await clients.verified
      .from('trek_revisions')
      .insert({ trek_id: kedarkantha, editor_id: uid('verified'), diff: { fields: { network_text: 'RLS test network' } } })
      .select('id')
      .single();
    expect(proposed.error).toBeNull();

    try {
      const selfReview = await clients.verified.rpc('review_revision', { p_revision_id: proposed.data!.id, p_approve: true });
      expect(selfReview.error?.code).toBe('42501');

      const approved = await expert.rpc('review_revision', { p_revision_id: proposed.data!.id, p_approve: true, p_note: 'ok' });
      expect(approved.data).toBe('approved');
      const after = await anon.from('treks').select('network_text').eq('id', kedarkantha).single();
      expect(after.data!.network_text).toBe('RLS test network');

      const again = await expert.rpc('review_revision', { p_revision_id: proposed.data!.id, p_approve: false });
      expect(again.error?.code).toBe('22023');
    } finally {
      await clients.admin.from('treks').update({ network_text: before.data!.network_text }).eq('id', kedarkantha);
      await clients.admin.from('trek_revisions').delete().eq('id', proposed.data!.id);
      await expert.auth.signOut();
    }
  });

  it('keeps new trek pages private until another reviewer publishes them', async () => {
    const expert = await signIn('expert');
    const created = await clients.verified.rpc('create_trek_draft', {
      p_trek: { name: 'RLS Test Trek', region_id: seedId('region:uttarakhand'), summary: 'Draft for tests', difficulty: 2, best_months: [5] },
      p_days: [{ day_number: 1, title: 'Day one' }],
    });
    expect(created.error).toBeNull();
    const { id, slug } = created.data as { id: string; slug: string };

    try {
      expect(slug).toMatch(/^rls-test-trek/);
      expect((await anon.from('treks').select('id').eq('id', id)).data).toEqual([]);
      expect((await clients.member.rpc('create_trek_draft', { p_trek: { name: 'x' }, p_days: [] })).error?.code).toBe('42501');

      const published = await expert.rpc('review_trek_draft', { p_trek_id: id, p_publish: true });
      expect(published.data).toBe('published');
      expect((await anon.from('treks').select('id').eq('id', id)).data).toHaveLength(1);
    } finally {
      await clients.admin.from('treks').delete().eq('id', id);
      await expert.auth.signOut();
    }
  });

  it('upgrades tiers from evidence: 1 log makes a trekker, 3 verified logs a verified trekker', async () => {
    const tier = async () => (await anon.from('profiles').select('tier').eq('user_id', uid('member')).single()).data!.tier;
    const ids: string[] = [];
    try {
      for (const [i, trek] of ['kedarkantha', 'brahmatal', 'dayara-bugyal'].entries()) {
        const log = await clients.member
          .from('trek_logs')
          .insert({
            user_id: uid('member'),
            trek_id: seedId(`trek:${trek}`),
            start_date: `2025-0${i + 1}-01`,
            end_date: `2025-0${i + 1}-05`,
            verification_status: 'pending',
            evidence_type: 'photo',
            evidence_path: `${uid('member')}/rls-test-${i}.jpg`,
          })
          .select('id')
          .single();
        ids.push(log.data!.id);
      }
      expect(await tier()).toBe('trekker');

      for (const id of ids) {
        const { error } = await clients.moderator.from('trek_logs').update({ verification_status: 'verified' }).eq('id', id);
        expect(error).toBeNull();
      }
      expect(await tier()).toBe('verified_trekker');

      await clients.moderator.from('trek_logs').update({ verification_status: 'rejected' }).eq('id', ids[0]);
      expect(await tier()).toBe('trekker');
    } finally {
      await clients.admin.from('trek_logs').delete().in('id', ids);
      expect(await tier()).toBe('member');
    }
  });
});

describe('logbook', () => {
  const kedarkantha = seedId('trek:kedarkantha');

  it("only accepts evidence from the owner's own folder, and pending logs need evidence", async () => {
    const base = { user_id: uid('trekker'), trek_id: kedarkantha, start_date: '2024-01-01', end_date: '2024-01-04' };

    const foreign = await clients.trekker
      .from('trek_logs')
      .insert({ ...base, verification_status: 'pending', evidence_type: 'certificate', evidence_path: `${uid('verified')}/their-cert.pdf` });
    expect(foreign.error?.code).toBe('42501');

    const noEvidence = await clients.trekker.from('trek_logs').insert({ ...base, verification_status: 'pending' });
    expect(noEvidence.error?.code).toBe('23514');

    const tooLong = await clients.trekker.from('trek_logs').insert({ ...base, end_date: '2024-06-01' });
    expect(tooLong.error?.code).toBe('23514');

    const cert = await clients.trekker
      .from('certifications')
      .insert({ user_id: uid('trekker'), type: 'bmc', issuer: 'RLS test institute', file_path: `${uid('member')}/x.pdf` });
    expect(cert.error?.code).toBe('42501');
  });

  it('shows pending certificates only to their owner and moderators', async () => {
    const created = await clients.trekker
      .from('certifications')
      .insert({ user_id: uid('trekker'), type: 'wfr', issuer: 'RLS test institute', file_path: `${uid('trekker')}/rls-cert.pdf` })
      .select('id, verification_status')
      .single();
    expect(created.error).toBeNull();
    expect(created.data!.verification_status).toBe('pending');
    const id = created.data!.id;

    try {
      expect((await anon.from('certifications').select('id').eq('id', id)).data).toEqual([]);
      expect((await clients.member.from('certifications').select('id').eq('id', id)).data).toEqual([]);
      expect((await clients.moderator.from('certifications').select('id').eq('id', id)).data).toHaveLength(1);

      const relocate = await clients.trekker
        .from('certifications')
        .update({ file_path: `${uid('verified')}/their-cert.pdf` })
        .eq('id', id);
      expect(relocate.error?.code).toBe('42501');
    } finally {
      await clients.trekker.from('certifications').delete().eq('id', id);
    }
  });

  it('exposes contribution counts, not contributions, to anyone', async () => {
    const counts = await anon.rpc('contribution_counts', { p_user_id: uid('member') }).single();
    expect(counts.error).toBeNull();
    const answers = await anon.from('answers').select('id', { count: 'exact', head: true }).eq('user_id', uid('member'));
    expect(counts.data!.answers).toBe(answers.count);
    expect(Object.keys(counts.data!).sort()).toEqual(
      ['accepted_answers', 'answers', 'approved_edits', 'condition_reports', 'published_pages', 'questions', 'verified_gpx'],
    );
    // Revisions themselves stay private to their editor and reviewers.
    expect((await anon.from('trek_revisions').select('id').limit(1)).data).toEqual([]);
  });
});

describe('operator onboarding and batches', () => {
  const ridgeline = seedId('operator:ridgeline-trek-co');

  it('lets anyone register an operator that stays unlisted until staff approve it', async () => {
    const withoutLicence = await clients.member.rpc('register_operator', {
      p_name: 'RLS Test Treks',
      p_description: '',
      p_website: 'https://example.com',
      p_licence_info: ' ',
      p_contact_email: 'rls@example.com',
      p_region_ids: [seedId('region:uttarakhand')],
    });
    expect(withoutLicence.error?.code).toBe('22023');

    const registered = await clients.member.rpc('register_operator', {
      p_name: 'RLS Test Treks',
      p_description: '',
      p_website: 'https://example.com',
      p_licence_info: 'Reg. no. RLS-1, Uttarakhand Tourism Development Board',
      p_contact_email: 'rls@example.com',
      p_region_ids: [seedId('region:uttarakhand')],
    });
    expect(registered.error).toBeNull();
    const { id } = registered.data as { id: string; slug: string };

    try {
      const operator = await anon.from('operators').select('listed, verified, commission_bps').eq('id', id).single();
      expect(operator.data).toEqual({ listed: false, verified: false, commission_bps: 1000 });
      expect((await anon.from('operator_safety').select('operator_id').eq('operator_id', id)).data).toHaveLength(1);

      const again = await clients.member.rpc('register_operator', {
        p_name: 'RLS Second',
        p_description: '',
        p_website: '',
        p_licence_info: 'Reg. no. RLS-2, Uttarakhand Tourism Development Board',
        p_contact_email: 'rls@example.com',
        p_region_ids: [seedId('region:uttarakhand')],
      });
      expect(again.error?.code).toBe('22023');

      // The new operator admin (roles are read per request by RLS) can edit, but not approve themselves.
      const edit = await clients.member.from('operators').update({ description: 'Edited' }).eq('id', id).select('id');
      expect(edit.data).toHaveLength(1);
      for (const change of [{ listed: true }, { verified: true }, { slug: 'rls-hijack' }]) {
        expect((await clients.member.from('operators').update(change).eq('id', id)).error?.code).toBe('42501');
      }
      expect((await anon.rpc('register_operator', { p_name: 'x', p_description: '', p_website: '', p_licence_info: '', p_contact_email: '', p_region_ids: [] })).error).not.toBeNull();
    } finally {
      await clients.admin.from('operators').delete().eq('id', id);
    }
  });

  it('keeps commission admin-only', async () => {
    expect((await clients.operator.from('operators').update({ commission_bps: 0 }).eq('id', ridgeline)).error?.code).toBe('42501');
    expect((await clients.moderator.from('operators').update({ commission_bps: 0 }).eq('id', ridgeline)).error?.code).toBe('42501');
  });

  it('derives seats left from bookings and refuses past or shrinking batches', async () => {
    const b1 = seedId('batch:b1');
    const before = await anon.from('batches').select('seats_total, seats_left').eq('id', b1).single();
    const taken = before.data!.seats_total - before.data!.seats_left;
    expect(taken).toBeGreaterThan(0);

    const shrink = await clients.operator.from('batches').update({ seats_total: taken - 1 }).eq('id', b1);
    expect(shrink.error?.code).toBe('22023');

    const grow = await clients.operator
      .from('batches')
      .update({ seats_total: before.data!.seats_total + 4, seats_left: 999 })
      .eq('id', b1)
      .select('seats_left')
      .single();
    expect(grow.data!.seats_left).toBe(before.data!.seats_left + 4);
    await clients.operator.from('batches').update({ seats_total: before.data!.seats_total }).eq('id', b1);

    const moved = await clients.operator.from('batches').update({ start_date: '2099-01-01' }).eq('id', b1);
    expect(moved.error?.code).toBe('22023');

    const past = await clients.operator.from('batches').insert({
      operator_id: ridgeline,
      trek_id: seedId('trek:kedarkantha'),
      start_date: '2020-01-01',
      end_date: '2020-01-05',
      price_minor: 100000,
      seats_total: 10,
      seats_left: 10,
    });
    expect(past.error?.code).toBe('22023');
  });

  it('counts a review toward an operator only when the verified log names that operator', async () => {
    const seeded = await anon.from('reviews').select('is_verified').eq('id', seedId('review:r1')).single();
    expect(seeded.data!.is_verified).toBe(true);

    // verified-hampta is verified but names no operator, so a review of Snowline does not count.
    const review = await clients.verified
      .from('reviews')
      .insert({
        user_id: uid('verified'),
        trek_id: seedId('trek:kedarkantha'),
        operator_id: seedId('operator:snowline-expeditions'),
        trek_log_id: seedId('log:verified-hampta'),
        rating_overall: 1,
        body: 'RLS test review that must not count.',
      })
      .select('id, is_verified, trek_id')
      .single();
    expect(review.error).toBeNull();
    try {
      expect(review.data!.is_verified).toBe(false);
      expect(review.data!.trek_id).toBe(seedId('trek:hampta-pass'));
      const snowline = await anon.from('operators').select('rating_count').eq('id', seedId('operator:snowline-expeditions')).single();
      expect(snowline.data!.rating_count).toBe(0);
    } finally {
      await clients.verified.from('reviews').delete().eq('id', review.data!.id);
    }
  });
});

describe('bookings', () => {
  const b1 = seedId('batch:b1');
  const book = (client: Client, batchId: string, count = 1, mode: 'deposit' | 'full' = 'deposit') =>
    client.rpc('create_booking', {
      p_batch_id: batchId,
      p_trekkers_count: count,
      p_trekker_details: Array.from({ length: count }, (_, i) => ({ name: `RLS Trekker ${i}`, age: 30 })),
      p_payment_mode: mode,
      p_contact_name: 'RLS Tester',
      p_contact_phone: '+91 90000 00001',
      p_emergency_name: 'RLS Emergency',
      p_emergency_phone: '+91 90000 00002',
    });
  const seats = async (batchId: string) => (await anon.from('batches').select('seats_left').eq('id', batchId).single()).data!.seats_left;

  it('prices server-side, holds seats, and lets only the buyer and operator see the booking', async () => {
    const before = await seats(b1);
    const created = await book(clients.member, b1, 2);
    expect(created.error).toBeNull();
    const booking = created.data as { id: string; amount_minor: number; payable_now_minor: number };
    try {
      expect(booking.amount_minor).toBe(2 * 1_250_000);
      expect(booking.payable_now_minor).toBe(500_000);
      expect(await seats(b1)).toBe(before - 2);

      expect((await clients.member.from('bookings').select('id').eq('id', booking.id)).data).toHaveLength(1);
      expect((await clients.operator.from('bookings').select('id').eq('id', booking.id)).data).toHaveLength(1);
      expect((await clients.trekker.from('bookings').select('id').eq('id', booking.id)).data).toEqual([]);
      expect((await anon.from('bookings').select('id').eq('id', booking.id)).data).toEqual([]);

      // No direct writes: the buyer cannot mark it paid, and only the service role can confirm.
      const forged = await clients.member.from('bookings').update({ payment_status: 'paid' }).eq('id', booking.id).select('id');
      expect(forged.data).toEqual([]);
      expect((await clients.member.rpc('confirm_booking_payment', { p_order_id: 'x', p_payment_id: 'y' })).error?.code).toBe('42501');
      expect((await clients.member.rpc('attach_payment_order', { p_booking_id: booking.id, p_provider: 'razorpay', p_order_id: 'x' })).error?.code).toBe('42501');

      const cancelled = await clients.member.rpc('cancel_pending_booking', { p_booking_id: booking.id });
      expect(cancelled.error).toBeNull();
      expect(await seats(b1)).toBe(before);
    } finally {
      await clients.admin.from('bookings').delete().eq('id', booking.id);
    }
  });

  it('refuses unverified operators, too many seats and anonymous callers', async () => {
    expect((await book(clients.member, seedId('batch:b2'))).error?.code).toBe('22023');
    expect((await book(clients.member, b1, 11)).error?.code).toBe('22023');
    expect((await book(anon, b1)).error).not.toBeNull();
  });

  it('confirms test payments once and returns the seats when an admin removes the booking', async () => {
    const before = await seats(b1);
    const created = await book(clients.member, b1, 1, 'full');
    const id = (created.data as { id: string }).id;
    try {
      const first = await clients.member.rpc('confirm_mock_payment', { p_booking_id: id });
      expect(first.error).toBeNull();
      expect(first.data).toBe(id);
      const again = await clients.member.rpc('confirm_mock_payment', { p_booking_id: id });
      expect(again.data).toBeNull();
      const paid = await clients.member.from('bookings').select('payment_status, provider').eq('id', id).single();
      expect(paid.data).toEqual({ payment_status: 'paid', provider: 'mock' });
      expect((await clients.trekker.rpc('confirm_mock_payment', { p_booking_id: id })).error?.code).toBe('P0002');
    } finally {
      const removed = await clients.admin.from('bookings').delete().eq('id', id).select('id');
      expect(removed.data).toHaveLength(1);
      expect(await seats(b1)).toBe(before);
    }
  });

  it("lets only the operator mark completion, which verifies the trekker's log", async () => {
    const booking = seedId('booking:member-b0');
    expect((await clients.member.rpc('set_booking_completion', { p_booking_id: booking, p_status: 'completed' })).error?.code).toBe('42501');
    expect((await clients.verified.rpc('set_booking_completion', { p_booking_id: booking, p_status: 'completed' })).error?.code).toBe('42501');
    const upcoming = await clients.operator.rpc('set_booking_completion', { p_booking_id: seedId('booking:trekker-b1'), p_status: 'completed' });
    expect(upcoming.error?.code).toBe('22023');

    try {
      const marked = await clients.operator.rpc('set_booking_completion', { p_booking_id: booking, p_status: 'completed' });
      expect(marked.error).toBeNull();
      const log = await anon
        .from('trek_logs')
        .select('verification_status, evidence_type, operator_id')
        .eq('booking_id', booking)
        .single();
      expect(log.data).toEqual({ verification_status: 'verified', evidence_type: 'booking', operator_id: seedId('operator:ridgeline-trek-co') });
      const tier = await anon.from('profiles').select('tier').eq('user_id', uid('member')).single();
      expect(tier.data!.tier).toBe('trekker');
      expect((await clients.operator.rpc('set_booking_completion', { p_booking_id: booking, p_status: 'no_show' })).error?.code).toBe('22023');
    } finally {
      const reset = await clients.admin.rpc('set_booking_completion', { p_booking_id: booking, p_status: 'pending' });
      expect(reset.error).toBeNull();
      expect((await anon.from('trek_logs').select('id').eq('booking_id', booking)).data).toEqual([]);
    }
  });
});

describe('booking methods and operator terms', () => {
  const ridgeline = seedId('operator:ridgeline-trek-co');
  const snowline = seedId('operator:snowline-expeditions');
  const hash = (tag: string) => tag.repeat(48).slice(0, 48) + Date.now().toString(16).padStart(16, '0').slice(-16);

  it('takes Trekkerz bookings only for operators that chose Trekkerz', async () => {
    const booked = await clients.member.rpc('create_booking', {
      p_batch_id: seedId('batch:b6'),
      p_trekkers_count: 1,
      p_trekker_details: [{ name: 'RLS Trekker', age: 30 }],
      p_payment_mode: 'deposit',
      p_contact_name: 'RLS Tester',
      p_contact_phone: '+91 90000 00001',
      p_emergency_name: 'RLS Emergency',
      p_emergency_phone: '+91 90000 00002',
    });
    expect(booked.error?.code).toBe('22023');
    expect(booked.error?.message).toMatch(/directly/);
  });

  it('lets operators choose how they are booked, but a website link is required for website bookings', async () => {
    const noUrl = await clients.operator.from('operators').update({ booking_method: 'website' }).eq('id', ridgeline);
    expect(noUrl.error?.code).toBe('23514');
    const notHttps = await clients.operator.from('operators').update({ booking_url: 'http://example.com/book' }).eq('id', ridgeline);
    expect(notHttps.error?.code).toBe('23514');
    try {
      const changed = await clients.operator
        .from('operators')
        .update({ booking_method: 'website', booking_url: 'https://example.com/ridgeline/book' })
        .eq('id', ridgeline)
        .select('booking_method, verified');
      // Changing where bookings go keeps the Verified badge; it is audited instead.
      expect(changed.data).toEqual([{ booking_method: 'website', verified: true }]);

      // A departure's own link takes precedence, so it is audited too.
      const b4 = seedId('batch:b4');
      const linked = await clients.operator.from('batches').update({ booking_url: 'https://example.com/ridgeline/brahmatal' }).eq('id', b4).select('id');
      expect(linked.data).toHaveLength(1);
      const audit = await clients.moderator
        .from('audit_log')
        .select('actor_id, data')
        .eq('entity', 'batches')
        .eq('entity_id', b4)
        .order('id', { ascending: false })
        .limit(1)
        .single();
      expect(audit.data!.actor_id).toBe(uid('operator'));
      expect(JSON.stringify(audit.data!.data)).toContain('https://example.com/ridgeline/brahmatal');
      expect((await clients.operator.from('batches').update({ booking_url: null }).eq('id', b4).select('id')).data).toHaveLength(1);
    } finally {
      const restored = await clients.operator
        .from('operators')
        .update({ booking_method: 'trekkerz', booking_url: null })
        .eq('id', ridgeline)
        .select('id');
      expect(restored.data).toHaveLength(1);
    }
  });

  it.skipIf(!service)('counts website clicks once per visitor and half hour, shown to staff and the operator only', async () => {
    const visitor = hash('a');
    // Only the server records clicks: its visitor hash uses a salt the browser never sees.
    expect((await anon.rpc('record_operator_click', { p_operator_id: snowline, p_visitor_hash: visitor })).error).not.toBeNull();
    expect((await clients.member.rpc('record_operator_click', { p_operator_id: snowline, p_visitor_hash: visitor })).error).not.toBeNull();

    const record = (args: { p_operator_id: string; p_visitor_hash: string; p_batch_id?: string; p_user_id?: string }) =>
      service!.rpc('record_operator_click', args);
    expect((await record({ p_operator_id: snowline, p_visitor_hash: visitor, p_user_id: uid('member') })).data).toBe(true);
    expect((await record({ p_operator_id: snowline, p_visitor_hash: visitor })).data).toBe(false);
    expect((await record({ p_operator_id: snowline, p_visitor_hash: visitor, p_batch_id: seedId('batch:b7') })).data).toBe(true);
    // Operators booked on Trekkerz or by contact have no outbound link to count.
    expect((await record({ p_operator_id: ridgeline, p_visitor_hash: visitor })).data).toBe(false);
    expect((await record({ p_operator_id: snowline, p_visitor_hash: 'nope' })).error?.code).toBe('22023');

    expect((await anon.from('operator_clicks').select('id')).data).toEqual([]);
    expect((await clients.operator.from('operator_clicks').select('id')).data).toEqual([]);
    expect((await anon.from('operator_clicks').insert({ operator_id: snowline, visitor_hash: visitor })).error).not.toBeNull();
    const rows = await clients.moderator.from('operator_clicks').select('batch_id, user_id').eq('visitor_hash', visitor).order('id');
    expect(rows.data).toEqual([
      { batch_id: null, user_id: uid('member') },
      { batch_id: seedId('batch:b7'), user_id: null },
    ]);
    const totals = await clients.moderator.rpc('operator_click_totals', { p_days: 30 });
    expect(Number(totals.data!.find((t) => t.operator_id === snowline)?.clicks)).toBeGreaterThanOrEqual(2);
    expect((await clients.operator.rpc('operator_click_totals', { p_days: 30 })).error?.code).toBe('42501');

    expect((await anon.rpc('operator_click_counts', { p_operator_id: snowline })).error).not.toBeNull();
    expect((await clients.operator.rpc('operator_click_counts', { p_operator_id: snowline })).error?.code).toBe('42501');
    const counts = await clients.moderator.rpc('operator_click_counts', { p_operator_id: snowline, p_days: 30 });
    expect(counts.error).toBeNull();
    expect((counts.data as { clicks: number }).clicks).toBeGreaterThanOrEqual(2);
    const own = await clients.operator.rpc('operator_click_counts', { p_operator_id: ridgeline });
    expect(own.error).toBeNull();
  });

  it('records business details and terms, and needs both before verification', async () => {
    const registered = await clients.member.rpc('register_operator', {
      p_name: 'RLS Terms Treks',
      p_description: '',
      p_website: 'https://example.com',
      p_licence_info: 'Reg. no. RLS-3, Uttarakhand Tourism Development Board',
      p_contact_email: 'rls@example.com',
      p_region_ids: [seedId('region:uttarakhand')],
      p_legal_name: 'RLS Terms Treks Pvt Ltd',
      p_business_address: '1 Test Road, Dehradun, Uttarakhand 248001',
      p_contact_phone: '+91 90000 00099',
    });
    expect(registered.error).toBeNull();
    const { id } = registered.data as { id: string };
    try {
      const fresh = await anon.from('operators').select('legal_name, contact_phone, terms_accepted_at').eq('id', id).single();
      expect(fresh.data).toEqual({ legal_name: 'RLS Terms Treks Pvt Ltd', contact_phone: '+91 90000 00099', terms_accepted_at: null });

      const forged = await clients.member.from('operators').update({ terms_accepted_at: new Date().toISOString() }).eq('id', id);
      expect(forged.error?.code).toBe('42501');
      const request = await clients.member.rpc('request_operator_verification', { p_operator_id: id });
      expect(request.error?.message).toMatch(/operator terms/);

      expect((await clients.trekker.rpc('accept_operator_terms', { p_operator_id: id, p_terms_version: '2026-12-18' })).error?.code).toBe('42501');
      const accepted = await clients.member.rpc('accept_operator_terms', { p_operator_id: id, p_terms_version: '2026-12-18' });
      expect(accepted.error).toBeNull();
      const after = await anon.from('operators').select('terms_version').eq('id', id).single();
      expect(after.data!.terms_version).toBe('2026-12-18');
      // Past the terms, the documents are what is still missing.
      expect((await clients.member.rpc('request_operator_verification', { p_operator_id: id })).error?.message).toMatch(/tourism registration/);

      // A new registered business name removes the Verified badge and voids the identity check.
      for (const check of ['licence', 'identity', 'leaders']) {
        const ticked = await clients.moderator.from('operator_verification_checks').insert({ operator_id: id, check_key: check });
        expect(ticked.error).toBeNull();
      }
      expect((await clients.moderator.from('operators').update({ verified: true }).eq('id', id)).error).toBeNull();
      const renamed = await clients.member.from('operators').update({ legal_name: 'RLS Renamed Pvt Ltd' }).eq('id', id).select('verified');
      expect(renamed.data).toEqual([{ verified: false }]);
      const left = await clients.moderator.from('operator_verification_checks').select('check_key').eq('operator_id', id);
      expect(left.data).toEqual([{ check_key: 'leaders' }]);
    } finally {
      await clients.admin.from('operators').delete().eq('id', id);
    }
  });
});

describe('gear', () => {
  const kedarkantha = seedId('trek:kedarkantha');

  it('lists rental partners near the start before online shops', async () => {
    const { data, error } = await anon.rpc('gear_partners_for_trek', { p_trek_id: kedarkantha });
    expect(error).toBeNull();
    expect(data!.map((p) => p.city)).toEqual(['Sankri', 'Online']);
    expect(Number(data![0].distance_km)).toBeLessThan(5);
  });

  it.skipIf(!service)('records each visitor click once per half hour and keeps clicks private', async () => {
    const partner = seedId('partner:online');
    const hash = 'f'.repeat(48) + Date.now().toString(16).padStart(16, '0').slice(-16);
    // Only the server (secret key) records clicks; a browser cannot submit its own visitor hashes.
    expect((await anon.rpc('record_gear_click', { p_partner_id: partner, p_trek_id: kedarkantha, p_visitor_hash: hash })).error).not.toBeNull();
    const first = await service!.rpc('record_gear_click', { p_partner_id: partner, p_trek_id: kedarkantha, p_visitor_hash: hash });
    expect(first.data).toBe(true);
    const again = await service!.rpc('record_gear_click', { p_partner_id: partner, p_trek_id: kedarkantha, p_visitor_hash: hash });
    expect(again.data).toBe(false);
    expect((await service!.rpc('record_gear_click', { p_partner_id: partner, p_visitor_hash: 'not-a-hash' })).error?.code).toBe('22023');

    expect((await anon.from('gear_clicks').select('id')).data).toEqual([]);
    expect((await clients.member.from('gear_clicks').select('id')).data).toEqual([]);
    const staff = await clients.moderator.from('gear_clicks').select('id').eq('visitor_hash', hash);
    expect(staff.data).toHaveLength(1);
    expect((await anon.from('gear_clicks').insert({ partner_id: partner })).error).not.toBeNull();
  });
});

describe('admin and moderation', () => {
  it('records who resolved a report and allows one open report per item', async () => {
    const entity = seedId('trek:kedarkantha');
    const created = await clients.member
      .from('reports')
      .insert({ reporter_id: uid('member'), entity_type: 'trek', entity_id: entity, reason: 'RLS test report' })
      .select('id')
      .single();
    expect(created.error).toBeNull();
    const id = created.data!.id;
    try {
      const duplicate = await clients.member
        .from('reports')
        .insert({ reporter_id: uid('member'), entity_type: 'trek', entity_id: entity, reason: 'again' });
      expect(duplicate.error?.code).toBe('23505');

      expect((await clients.member.from('reports').update({ status: 'dismissed' }).eq('id', id).select('id')).data).toEqual([]);
      const resolved = await clients.moderator
        .from('reports')
        .update({ status: 'resolved', resolved_by: uid('admin') })
        .eq('id', id)
        .select('status, resolved_by, resolved_at')
        .single();
      expect(resolved.data).toMatchObject({ status: 'resolved', resolved_by: uid('moderator') });
      expect(resolved.data!.resolved_at).not.toBeNull();
      expect((await clients.moderator.from('reports').update({ reason: 'edited' }).eq('id', id)).error?.code).toBe('42501');
    } finally {
      await clients.admin.from('reports').update({ status: 'dismissed' }).eq('id', id);
    }
  });

  it('rate-limits what users post', async () => {
    const ids: string[] = [];
    try {
      for (let i = 0; i < 10; i++) {
        const { data, error } = await clients.member
          .from('certifications')
          .insert({ user_id: uid('member'), type: 'other', issuer: `RLS rate test ${i}` })
          .select('id')
          .single();
        expect(error).toBeNull();
        ids.push(data!.id);
      }
      const over = await clients.member.from('certifications').insert({ user_id: uid('member'), type: 'other', issuer: 'RLS rate test 10' });
      expect(over.error?.code).toBe('22023');
      expect(over.error?.message).toMatch(/too often/);
    } finally {
      await clients.member.from('certifications').delete().in('id', ids);
    }
  });

  it('shows metrics to staff only', async () => {
    expect((await clients.member.rpc('admin_metrics', { p_days: 30 })).error?.code).toBe('42501');
    const { data, error } = await clients.moderator.rpc('admin_metrics', { p_days: 30 });
    expect(error).toBeNull();
    const metrics = data as { signups: { total: number }; test_bookings: number; money: unknown[] };
    expect(metrics.signups.total).toBeGreaterThanOrEqual(7);
    // Seeded bookings are test-mode and never count as revenue.
    expect(metrics.test_bookings).toBeGreaterThanOrEqual(2);
    expect(metrics.money).toEqual([]);
  });

  it('lets admins grant tiers and roles, but not remove their own admin role', async () => {
    const promoted = await clients.admin.from('profiles').update({ tier: 'trail_expert' }).eq('user_id', uid('member')).select('tier').single();
    expect(promoted.data!.tier).toBe('trail_expert');
    await clients.admin.from('profiles').update({ tier: 'member' }).eq('user_id', uid('member'));
    // Moderators cannot touch other people's profiles at all (RLS matches no rows).
    expect((await clients.moderator.from('profiles').update({ tier: 'trail_expert' }).eq('user_id', uid('member')).select('tier')).data).toEqual([]);

    const own = await clients.admin.from('user_roles').select('id').eq('user_id', uid('admin')).eq('role', 'admin').single();
    const removed = await clients.admin.from('user_roles').delete().eq('id', own.data!.id);
    expect(removed.error?.code).toBe('42501');
    expect((await clients.admin.from('user_roles').select('id').eq('id', own.data!.id)).data).toHaveLength(1);
  });
});
