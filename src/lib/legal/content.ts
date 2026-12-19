import type { Company } from './company';

/**
 * Long-form legal copy. It lives here rather than in i18n/en.ts because it is reviewed by a lawyer
 * as a whole. These are starting drafts that describe how Trekkerz actually works; have them
 * reviewed before launch.
 */
export type LegalBlock = string | { list: string[] };

export interface LegalSection {
  heading: string;
  blocks: LegalBlock[];
}

export interface LegalDocument {
  title: string;
  description: string;
  sections: LegalSection[];
}

/** The business behind Trekkerz, with its address when one is set: "Trekkerz" or "X, address". */
function entity(c: Company): string {
  return c.address ? `${c.legalName}, ${c.address}` : c.legalName;
}

/** How the documents name us: `Trekkerz ("we", "us")`, or the registered entity plus "Trekkerz". */
function weAre(c: Company): string {
  return `${entity(c)} (${c.legalName === 'Trekkerz' ? '' : '"Trekkerz", '}"we", "us")`;
}

/** "our grievance officer at grievance@…", with the officer's name when one is set. */
function grievanceContact(c: Company): string {
  return c.grievanceOfficer
    ? `our grievance officer, ${c.grievanceOfficer} (${c.grievanceEmail})`
    : `our grievance officer at ${c.grievanceEmail}`;
}

export function termsOfUse(c: Company): LegalDocument {
  return {
    title: 'Terms of use',
    description: 'The rules for using Trekkerz, booking treks through it, and posting content.',
    sections: [
      {
        heading: 'Who we are',
        blocks: [
          `These terms are between you and ${weAre(c)}. By using Trekkerz you agree to these terms, our Privacy policy and our Cancellation and refund policy.`,
        ],
      },
      {
        heading: 'What Trekkerz is, and is not',
        blocks: [
          'Trekkerz is an independent guide to multi-day treks and a marketplace that lists independent trekking operators. Treks are sold and run by those operators. We are not a tour operator: the operator you book is responsible for running the trek, including guides, permits, camps, food, safety equipment and decisions on the mountain.',
          'Trek pages, maps, GPX tracks and safety information are a guide, compiled from contributors and operators. Mountain conditions change quickly. Always check with your operator and the local authorities before and during a trek.',
        ],
      },
      {
        heading: 'Your account',
        blocks: [
          'You sign in with a one-time code sent to your email, or with Google. Keep access to your email secure, give accurate information, and use one account per person. You must be 18 or older to create an account or make a booking.',
        ],
      },
      {
        heading: 'Bookings and payments',
        blocks: [
          'Your agreement for the trek is always with the operator. Each operator chooses how you book its departures:',
          {
            list: [
              'On the operator’s website: "Book on website" takes you to the operator’s own booking page. The booking, payment and any refund are between you and the operator, under its terms. Trekkerz is not a party to that contract and does not receive your payment.',
              'By contacting the operator: you agree the booking and pay the operator directly, under its terms.',
              'On Trekkerz, where an operator offers it: seats are held for 15 minutes while you pay a deposit or the full price through our payment partner, Razorpay. We keep our commission and pass the rest to the operator. Any balance is paid directly to the operator, as they instruct, and is governed by their terms.',
            ],
          },
          'Each operator’s page shows its registered business name, address and customer care number. Prices are set by operators and shown in Indian rupees, including any taxes the operator charges. Cancellations and refunds for payments made through Trekkerz are covered by our Cancellation and refund policy; for other bookings, the operator’s own policy applies.',
        ],
      },
      {
        heading: 'Safety and your responsibilities',
        blocks: [
          'Trekking at altitude carries real risks, including altitude sickness, injury, severe weather and limited access to medical help. Altitude sickness can affect anyone, however fit. You are responsible for judging whether a trek suits your health, fitness and experience, for following your trek leader’s instructions, and for carrying suitable gear. We strongly recommend travel insurance that covers high-altitude trekking and evacuation.',
        ],
      },
      {
        heading: 'Content you post',
        blocks: [
          'You keep ownership of the logs, reviews, questions, answers, condition reports, trek edits, GPX tracks and photos you post. You give us a non-exclusive, royalty-free licence to host, display and adapt them on Trekkerz. Only post content that is true, that you have the right to share, and that does not include other people’s personal information without their permission.',
          'Reviews must describe a trek you actually did with that operator. Trail Experts and moderators review edits before they appear, and we may edit or remove content that breaks these terms.',
        ],
      },
      {
        heading: 'Verification, tiers and badges',
        blocks: [
          'Moderators check the evidence you submit for treks and certificates, but cannot guarantee it. Tiers and badges show what has been logged and checked on Trekkerz. They are not a certification of skill or fitness.',
        ],
      },
      {
        heading: 'Operator listings and ranking',
        blocks: [
          'Operators provide their own safety disclosures; anything they leave blank is shown as "Not disclosed". Every operator accepts our operator terms, including that what it publishes is accurate. The Verified badge means we have checked its licence and documents, but we do not supervise its treks or its website. Operator ranking never depends on payment, and sponsored listings are labelled.',
        ],
      },
      {
        heading: 'Gear partner links',
        blocks: [
          'Some gear links are affiliate links: we may earn a commission if you buy, at no extra cost to you. Partners are responsible for their products, prices and service.',
        ],
      },
      {
        heading: 'Things you must not do',
        blocks: [
          {
            list: [
              'Post false, misleading or abusive content, or impersonate someone else.',
              'Submit evidence that is not yours, or try to get around verification or rate limits.',
              'Scrape the site, overload it, or try to access data that is not yours.',
              'Use Trekkerz for anything unlawful.',
            ],
          },
          'We may suspend accounts that break these terms.',
        ],
      },
      {
        heading: 'Our liability',
        blocks: [
          'To the extent the law allows, we are not liable for the acts or omissions of operators, gear partners or other users, or for losses arising from mountain conditions. Our total liability to you for any booking is limited to the amount you paid through Trekkerz for that booking. Nothing in these terms limits rights you have under consumer protection law.',
        ],
      },
      {
        heading: 'Changes and governing law',
        blocks: [
          'We may update these terms; the date at the top shows the latest version, and we will tell you about significant changes. These terms are governed by the laws of India, and the courts at ' +
            `${c.jurisdiction} have jurisdiction. Questions: ${c.supportEmail}.`,
        ],
      },
    ],
  };
}

export function privacyPolicy(c: Company): LegalDocument {
  return {
    title: 'Privacy policy',
    description: 'What personal data Trekkerz collects, why, who sees it, and your rights.',
    sections: [
      {
        heading: 'Who is responsible',
        blocks: [
          `${c.address ? `${entity(c)},` : entity(c)} decides how your personal data is used (the "data fiduciary" under India’s Digital Personal Data Protection Act, 2023). Contact us at ${c.privacyEmail}.`,
        ],
      },
      {
        heading: 'What we collect',
        blocks: [
          {
            list: [
              'Account: your email address, and your name and profile picture if you sign in with Google.',
              'Profile: the display name, handle, bio and home region you choose to add.',
              'Logbook: the treks you log, their dates and operators, and the evidence you upload (certificates, GPX tracks, photos). Evidence files are private: only you and our moderators can open them.',
              'Bookings: the names and ages of the trekkers, your mobile number, and an emergency contact’s name and phone number.',
              'Payments: Razorpay processes your payment. We store the order and payment references and amounts, never your card or bank details.',
              'Content you post: reviews, questions, answers, condition reports, trek edits and reports.',
              'Technical data: sign-in cookies, and server logs (including IP addresses) kept for security. When you follow a gear partner link or an operator’s "Book on website" link we store a daily-changing, salted hash of your IP address and browser, never the address itself.',
            ],
          },
        ],
      },
      {
        heading: 'Why we use it',
        blocks: [
          {
            list: [
              'To run your account and show your logbook, profile and contributions.',
              'To make bookings on Trekkerz: we share the trekker names and ages, your contact number and the emergency contact with the operator you book. When you book on an operator’s website or contact an operator directly, what you give the operator is covered by the operator’s own privacy policy.',
              'To verify treks and certificates, and to keep reviews honest.',
              'To send emails you need, such as sign-in codes and booking confirmations. We do not send marketing emails without your consent.',
              'To keep Trekkerz safe and prevent abuse and fraud, and to meet legal, tax and accounting obligations.',
            ],
          },
          'We do not sell your personal data, and we do not use advertising trackers.',
        ],
      },
      {
        heading: 'What is public',
        blocks: [
          'Your public profile shows your display name, handle, tier, trek statistics, badges, contributions, verified certificates and trek history. It can be shared by link but is hidden from search engines. Reviews, questions, answers and condition reports appear with your display name.',
        ],
      },
      {
        heading: 'Who processes data for us',
        blocks: [
          {
            list: [
              'Supabase: database, sign-in and file storage.',
              'Vercel: website hosting.',
              'Razorpay: payments.',
              'Resend: transactional email.',
              'Google: only if you choose Google sign-in.',
              'OpenFreeMap: map tiles, requested directly by your browser.',
            ],
          },
          'Some of these providers may store or process data outside India. We use them under contracts that protect your data.',
        ],
      },
      {
        heading: 'How long we keep it',
        blocks: [
          'We keep your account data until you delete your account. You can do that yourself at the bottom of your account page; it removes your profile, logbook, uploads and posts straight away. Trek edits and GPX tracks already published stay on the trek pages without your name. Records of paid bookings are kept for as long as tax and accounting law requires, without phone numbers, emergency contacts or trekker details. Server logs are kept for a short period for security.',
        ],
      },
      {
        heading: 'Your rights',
        blocks: [
          `You can ask to see, correct or delete your personal data, withdraw consent, or nominate someone to act for you, by writing to ${c.privacyEmail}. You can edit your profile and logbook, and delete your account, yourself in your account. If you are not satisfied with our answer, contact ${grievanceContact(c)}, and then the Data Protection Board of India.`,
        ],
      },
      {
        heading: 'Cookies and offline copies',
        blocks: [
          'We only use the cookies needed to keep you signed in. Trek pages you save for offline use are stored in your browser on your device, and you can remove them from the Saved for offline page.',
        ],
      },
      {
        heading: 'Children',
        blocks: ['Trekkerz is not meant for anyone under 18. Please do not create an account if you are under 18.'],
      },
      {
        heading: 'Security and changes',
        blocks: [
          'Data is encrypted in transit, access is enforced by database rules, and private files are only shared through short-lived links. We will update this policy as Trekkerz changes; the date at the top shows the latest version.',
        ],
      },
    ],
  };
}

export function refundPolicy(c: Company): LegalDocument {
  return {
    title: 'Cancellation and refund policy',
    description: 'How cancellations and refunds work for treks booked and paid through Trekkerz.',
    sections: [
      {
        heading: 'Which bookings this covers',
        blocks: [
          `This policy covers payments you make through Trekkerz. If you book on an operator’s own website or directly with an operator, the operator takes your payment and its own cancellation and refund policy applies: contact the operator to cancel. If you cannot reach them, email us at ${c.supportEmail} and we will help.`,
        ],
      },
      {
        heading: 'Before you pay',
        blocks: [
          'When you start a booking, the seats are held for 15 minutes. You can cancel an unpaid booking at any time from Your bookings; nothing is charged. Unpaid holds lapse automatically.',
        ],
      },
      {
        heading: 'If you cancel a paid booking',
        blocks: [
          `Each operator sets its own cancellation policy. It is shown on the operator’s page, on the booking form before you pay, and in your confirmation email. To cancel, contact the operator and email us at ${c.supportEmail} with your booking reference. We refund the amount you paid through Trekkerz in line with that policy.`,
        ],
      },
      {
        heading: 'If the operator cancels',
        blocks: [
          'If the operator cancels the departure, for any reason including weather or permits, you get a full refund of the amount you paid through Trekkerz, or you can move to another date if you and the operator agree.',
        ],
      },
      {
        heading: 'If your payment arrives late',
        blocks: [
          'If your payment reaches us after the seat hold expired and the departure has filled up, we refund the payment in full.',
        ],
      },
      {
        heading: 'How refunds are paid',
        blocks: [
          `Refunds go back to the original payment method through Razorpay. We start the refund within ${c.refundProcessingDays} working days of it being approved; your bank usually takes a further 5 to 7 working days to credit it.`,
          'Balances you pay directly to the operator are refunded by the operator under their policy.',
        ],
      },
      {
        heading: 'Questions and complaints',
        blocks: [
          `Email ${c.supportEmail}. If you are not satisfied with our answer, contact ${grievanceContact(c)}.`,
        ],
      },
    ],
  };
}

/** Terms every trekking company accepts when it registers (version: OPERATOR_TERMS_VERSION). */
export function operatorTerms(c: Company): LegalDocument {
  return {
    title: 'Operator terms',
    description: 'The terms trekking companies accept to list their treks and departures on Trekkerz.',
    sections: [
      {
        heading: 'About these terms',
        blocks: [
          `These terms apply to every trekking company ("you") that lists on Trekkerz. They are between you and ${weAre(c)}, and add to our Terms of use. The person who registers your company, or who ticks "I accept" in your dashboard, confirms they may agree to them for your company.`,
        ],
      },
      {
        heading: 'What Trekkerz does',
        blocks: [
          'Trekkerz lists your company page, safety disclosure, departures and verified reviews, and shows your departures on the pages of the treks you run. Ranking depends on how much safety information you disclose, never on payment; paid promotion is labelled.',
          'You choose how trekkers book you: on your own website, by contacting you, or on Trekkerz where we offer it. For bookings on your website or made directly with you, you are the seller: Trekkerz is not a party to the booking and does not receive the payment.',
        ],
      },
      {
        heading: 'What you publish must be accurate',
        blocks: [
          'You confirm that the descriptions, images, prices, departures, safety disclosure and business details you publish on Trekkerz are accurate and correspond to the trek you actually provide, including its route, duration, difficulty, inclusions, group size, guide ratio and safety equipment. Keep them up to date, and close departures you no longer run.',
          'Your "Book on website" link must go to your own genuine booking page.',
        ],
      },
      {
        heading: 'Licences and verification',
        blocks: [
          'You hold and keep valid every registration and licence your treks need, including your state tourism registration and your GST or business registration, and your trek leaders hold the qualifications you state. Documents you upload for verification must be genuine.',
          'Tell us within 7 days if a licence or registration expires, is suspended or changes. We may remove the Verified badge, hide departures or suspend your listing while we check.',
        ],
      },
      {
        heading: 'Bookings, payments and refunds',
        blocks: [
          'For bookings made on your website or directly with you, you take the payment, issue the trekker any tax invoice, and handle cancellations and refunds under the policy you publish. Show trekkers your cancellation policy before they pay.',
          'Bookings and payments through Trekkerz, where offered, need a separate written agreement covering our commission and how and when we pay you.',
        ],
      },
      {
        heading: 'Running treks safely',
        blocks: [
          'You alone are responsible for running your treks, including guides, permits, camps, food, equipment, emergency plans and evacuation, decisions on the mountain, and complying with the law and the instructions of local authorities. We strongly recommend insurance for your trekkers and your company.',
        ],
      },
      {
        heading: 'Trekkers’ personal data',
        blocks: [
          'Use the personal data you receive about trekkers only to run their booking and trek, keep it secure, and comply with the Digital Personal Data Protection Act, 2023. Do not use it for marketing without the trekker’s consent.',
        ],
      },
      {
        heading: 'Complaints',
        blocks: [
          `Give trekkers a way to complain to you. When we forward you a complaint, reply within 48 hours and work with the trekker to resolve it within one month. You can also reach ${grievanceContact(c)}.`,
        ],
      },
      {
        heading: 'Fees',
        blocks: [
          'Listing on Trekkerz is free. Any fee or commission is agreed with you in writing before it applies, and we give you at least 30 days’ notice of any change.',
        ],
      },
      {
        heading: 'Reviews and fair play',
        blocks: [
          'Do not write, buy or ask for fake reviews, review your own company, or offer anything for a positive review. Do not try to influence ranking or verification except by disclosing accurate safety information.',
        ],
      },
      {
        heading: 'Suspension and removal',
        blocks: [
          'We may edit or remove content, remove the Verified badge, or suspend or remove your listing if you break these terms, give false information, or if we receive credible safety complaints. We keep a record of companies whose listings were removed. You can close your listing at any time by emailing us.',
        ],
      },
      {
        heading: 'Responsibility',
        blocks: [
          'You are responsible for claims that arise from your treks, your bookings and what you publish on Trekkerz, and, to the extent the law allows, you will make good any loss we suffer from a third-party claim caused by your breach of these terms. Our liability to you is limited to the fees you paid us in the previous 12 months.',
        ],
      },
      {
        heading: 'Changes and governing law',
        blocks: [
          'We may update these terms. We will tell you about significant changes by email and in your dashboard, where you can accept the new version; the date at the top shows the latest version. These terms are governed by the laws of India, and the courts at ' +
            `${c.jurisdiction} have jurisdiction. Questions: ${c.supportEmail}.`,
        ],
      },
    ],
  };
}
