import 'server-only';
import { sendEmail } from '@/lib/email/send';
import { noticeEmail } from '@/lib/email/templates';
import { siteUrl } from '@/lib/env';
import { t } from '@/lib/i18n';
import { company } from '@/lib/legal/company';

/**
 * Onboarding emails. Staff notices go to the support inbox; replies to emails sent to businesses
 * come back there too. Like booking emails, these never throw: a failed email must not fail the
 * action that triggered it.
 */
const staffInbox = () => company.supportEmail;
const emails = (...addresses: Array<string | null | undefined>) => [...new Set(addresses.filter((a): a is string => Boolean(a)))];

async function sendAll(to: string[], email: ReturnType<typeof noticeEmail>) {
  await Promise.all(to.map((address) => sendEmail({ to: address, ...email })));
}

export async function notifyOperatorRegistered(input: {
  operatorId: string;
  name: string;
  licenceInfo: string;
  contactEmail: string;
  website: string | null;
  legalName: string;
  businessAddress: string;
  contactPhone: string;
  registrantEmail: string | null;
}) {
  const dashboard = `${siteUrl()}/operator/${input.operatorId}/verification`;
  await Promise.all([
    sendAll(
      [staffInbox()],
      noticeEmail({
        subject: t('onboardingEmails.adminRegisteredSubject', { name: input.name }),
        title: t('onboardingEmails.adminRegisteredTitle'),
        rows: [
          [t('onboardingEmails.company'), input.name],
          [t('onboardingEmails.legalName'), input.legalName],
          [t('onboardingEmails.address'), input.businessAddress],
          [t('onboardingEmails.phone'), input.contactPhone],
          [t('onboardingEmails.licence'), input.licenceInfo],
          [t('onboardingEmails.contact'), input.contactEmail],
          [t('onboardingEmails.website'), input.website ?? '–'],
          [t('onboardingEmails.registeredBy'), input.registrantEmail ?? '–'],
        ],
        paragraphs: [t('onboardingEmails.adminRegisteredBody')],
        link: { href: `${siteUrl()}/admin/operators`, label: t('onboardingEmails.openOperatorsAdmin') },
        replyTo: input.contactEmail,
      }),
    ),
    sendAll(
      emails(input.registrantEmail, input.contactEmail),
      noticeEmail({
        subject: t('onboardingEmails.operatorRegisteredSubject'),
        title: t('onboardingEmails.operatorRegisteredTitle', { name: input.name }),
        paragraphs: [
          t('onboardingEmails.operatorRegisteredIntro'),
          t('onboardingEmails.operatorSteps.upload'),
          t('onboardingEmails.operatorSteps.safety'),
          t('onboardingEmails.operatorSteps.booking'),
          t('onboardingEmails.operatorSteps.departures'),
          t('onboardingEmails.operatorSteps.request'),
          t('onboardingEmails.replyNote'),
        ],
        link: { href: dashboard, label: t('onboardingEmails.openDashboard') },
        replyTo: staffInbox(),
      }),
    ),
  ]);
}

export async function notifyVerificationRequested(input: { name: string; licenceInfo: string | null; contactEmail: string | null; documents: number }) {
  await sendAll(
    [staffInbox()],
    noticeEmail({
      subject: t('onboardingEmails.verificationRequestedSubject', { name: input.name }),
      title: t('onboardingEmails.verificationRequestedTitle', { name: input.name }),
      rows: [
        [t('onboardingEmails.licence'), input.licenceInfo ?? '–'],
        [t('onboardingEmails.contact'), input.contactEmail ?? '–'],
        [t('onboardingEmails.documents'), String(input.documents)],
      ],
      paragraphs: [t('onboardingEmails.verificationRequestedBody')],
      link: { href: `${siteUrl()}/admin/operators`, label: t('onboardingEmails.openOperatorsAdmin') },
      replyTo: input.contactEmail ?? undefined,
    }),
  );
}

/** Sent when an operator's licence or name change removed its Verified badge. */
export async function notifyLicenceChanged(input: { name: string; licenceInfo: string; contactEmail: string | null }) {
  await sendAll(
    [staffInbox()],
    noticeEmail({
      subject: t('onboardingEmails.licenceChangedSubject', { name: input.name }),
      title: t('onboardingEmails.licenceChangedTitle', { name: input.name }),
      rows: [[t('onboardingEmails.licence'), input.licenceInfo]],
      paragraphs: [t('onboardingEmails.licenceChangedBody')],
      link: { href: `${siteUrl()}/admin/operators`, label: t('onboardingEmails.openOperatorsAdmin') },
      replyTo: input.contactEmail ?? undefined,
    }),
  );
}

/** Sent when a listed company changes how trekkers book it, so staff can check the new link. */
export async function notifyBookingLinkChanged(input: {
  name: string;
  method: string;
  url: string | null;
  contactEmail: string | null;
  /** Set when the link belongs to one departure ("Trek, date"); it then takes precedence. */
  departure?: string;
}) {
  await sendAll(
    [staffInbox()],
    noticeEmail({
      subject: t('onboardingEmails.bookingChangedSubject', { name: input.name }),
      title: t('onboardingEmails.bookingChangedTitle', { name: input.name }),
      rows: [
        [t('onboardingEmails.bookingMethod'), t(`bookingMethod.options.${input.method as 'website' | 'contact' | 'trekkerz'}.label`)],
        ...(input.departure ? [[t('onboardingEmails.departure'), input.departure] as [string, string]] : []),
        [t('onboardingEmails.bookingUrl'), input.url ?? '–'],
      ],
      paragraphs: [t('onboardingEmails.bookingChangedBody')],
      link: { href: `${siteUrl()}/admin/operators`, label: t('onboardingEmails.openOperatorsAdmin') },
      replyTo: input.contactEmail ?? undefined,
    }),
  );
}

export async function notifyOperatorStatus(input: { kind: 'listed' | 'verified'; name: string; slug: string; to: Array<string | null> }) {
  const listed = input.kind === 'listed';
  await sendAll(
    emails(...input.to),
    noticeEmail({
      subject: t(listed ? 'onboardingEmails.listedSubject' : 'onboardingEmails.verifiedSubject', { name: input.name }),
      title: t(listed ? 'onboardingEmails.listedTitle' : 'onboardingEmails.verifiedTitle', { name: input.name }),
      paragraphs: [t(listed ? 'onboardingEmails.listedBody' : 'onboardingEmails.verifiedBody'), t('onboardingEmails.replyNote')],
      link: { href: `${siteUrl()}/operators/${input.slug}`, label: t('onboardingEmails.viewCompanyPage') },
      replyTo: staffInbox(),
    }),
  );
}

export interface PartnerApplicationSummary {
  name: string;
  city: string;
  type: 'rental' | 'retail';
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  registrationInfo: string;
  link: string | null;
}

export async function notifyPartnerApplication(app: PartnerApplicationSummary) {
  await Promise.all([
    sendAll(
      [staffInbox()],
      noticeEmail({
        subject: t('onboardingEmails.partnerAdminSubject', { name: app.name }),
        title: t('onboardingEmails.partnerAdminTitle'),
        rows: [
          [t('onboardingEmails.shop'), app.name],
          [t('onboardingEmails.town'), app.city],
          [t('onboardingEmails.type'), t(`partnerApply.types.${app.type}`)],
          [t('onboardingEmails.contact'), `${app.contactName} · ${app.contactEmail}`],
          [t('onboardingEmails.phone'), app.contactPhone],
          [t('onboardingEmails.registration'), app.registrationInfo],
          [t('onboardingEmails.website'), app.link ?? '–'],
        ],
        paragraphs: [t('onboardingEmails.partnerAdminBody')],
        link: { href: `${siteUrl()}/admin/partners`, label: t('onboardingEmails.openPartnersAdmin') },
        replyTo: app.contactEmail,
      }),
    ),
    sendAll(
      [app.contactEmail],
      noticeEmail({
        subject: t('onboardingEmails.partnerReceivedSubject', { name: app.name }),
        title: t('onboardingEmails.partnerReceivedTitle', { name: app.contactName }),
        paragraphs: [t('onboardingEmails.partnerReceivedBody'), t('onboardingEmails.replyNote')],
        replyTo: staffInbox(),
      }),
    ),
  ]);
}

export async function notifyPartnerDecision(input: { approved: boolean; name: string; to: string; note: string | null }) {
  const approved = input.approved;
  await sendAll(
    [input.to],
    noticeEmail({
      subject: t(approved ? 'onboardingEmails.partnerApprovedSubject' : 'onboardingEmails.partnerRejectedSubject', { name: input.name }),
      title: t(approved ? 'onboardingEmails.partnerApprovedTitle' : 'onboardingEmails.partnerRejectedTitle', { name: input.name }),
      rows: !approved && input.note ? [[t('onboardingEmails.reason'), input.note]] : [],
      paragraphs: [approved ? t('onboardingEmails.partnerApprovedBody') : t('onboardingEmails.partnerRejectedBody'), t('onboardingEmails.replyNote')],
      link: approved ? { href: `${siteUrl()}/treks`, label: t('nav.treks') } : undefined,
      replyTo: staffInbox(),
    }),
  );
}
