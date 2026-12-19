import { Suspense } from 'react';
import { CircleCheck } from 'lucide-react';
import { TierBadge } from '@/components/common/tier-badge';
import { ReportButton } from '@/components/common/report-button';
import { Badge } from '@/components/ui/badge';
import type { Author, ConditionReport, Question } from '@/lib/data/community';
import { formatDate } from '@/lib/format';
import { t } from '@/lib/i18n';
import { AcceptAnswerIsland, AnswerIsland, AskQuestionIsland, ReportConditionsIsland } from './community-islands';
import { Section } from './trek-sections';

/** Every contribution shows its author's tier so readers can weigh it. */
function Byline({ author, date }: { author: Author | null; date: string }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
      {author ? (
        <>
          <span className="font-medium text-foreground">{author.displayName}</span>
          <TierBadge tier={author.tier} />
        </>
      ) : null}
      <span>{formatDate(date)}</span>
    </p>
  );
}

export function ConditionReports({
  trekId,
  slug,
  reports,
}: {
  trekId: string;
  slug: string;
  reports: ConditionReport[];
}) {
  return (
    <Section id="conditions" title={t('community.conditionsTitle')}>
      {reports.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('community.noConditions')}</p>
      ) : (
        <ul className="space-y-3">
          {reports.map((report) => (
            <li key={report.id} className="space-y-2 rounded-card border bg-card p-4">
              <p className="text-sm font-semibold">{t('community.observed', { date: formatDate(report.observedOn) })}</p>
              <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
                {(
                  [
                    [t('community.trailStatus'), report.trailStatus],
                    [t('community.snow'), report.snow],
                    [t('community.weather'), report.weather],
                  ] as const
                )
                  .filter(([, value]) => value)
                  .map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-xs text-muted-foreground">{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
              </dl>
              {report.note ? <p className="text-sm">{report.note}</p> : null}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Byline author={report.author} date={report.observedOn} />
                <ReportButton entityType="condition_report" entityId={report.id} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <Suspense fallback={null}>
        <ReportConditionsIsland trekId={trekId} slug={slug} />
      </Suspense>
    </Section>
  );
}

export function Questions({ trekId, slug, questions }: { trekId: string; slug: string; questions: Question[] }) {
  return (
    <Section id="questions" title={t('community.qaTitle')}>
      <Suspense fallback={null}>
        <AskQuestionIsland trekId={trekId} slug={slug} />
      </Suspense>
      {questions.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('community.noQuestions')}</p>
      ) : (
        <ul className="space-y-4">
          {questions.map((question) => (
            <li key={question.id} className="space-y-3 rounded-card border bg-card p-4">
              <div className="space-y-1">
                <p className="font-medium">{question.body}</p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Byline author={question.author} date={question.createdAt} />
                  <ReportButton entityType="question" entityId={question.id} />
                </div>
              </div>
              {question.answers.length > 0 ? (
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    {question.answers.length === 1
                      ? t('community.oneAnswer')
                      : t('community.answersCount', { count: question.answers.length })}
                  </p>
                  <ul className="space-y-3 border-l-2 pl-4">
                    {question.answers.map((answer) => (
                      <li key={answer.id} className="space-y-1">
                        {answer.accepted ? (
                          <Badge variant="success">
                            <CircleCheck aria-hidden="true" />
                            {t('community.accepted')}
                          </Badge>
                        ) : null}
                        <p className="text-sm">{answer.body}</p>
                        <div className="flex flex-wrap items-center gap-2">
                          <Byline author={answer.author} date={answer.createdAt} />
                          {!answer.accepted ? (
                            <Suspense fallback={null}>
                              <AcceptAnswerIsland answerId={answer.id} questionAuthorId={question.author?.userId ?? null} />
                            </Suspense>
                          ) : null}
                          <ReportButton entityType="answer" entityId={answer.id} />
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <Suspense fallback={null}>
                <AnswerIsland questionId={question.id} slug={slug} />
              </Suspense>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
