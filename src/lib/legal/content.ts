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

export function termsOfUse(c: Company): LegalDocument {
  return {
    title: 'Terms of use',
    description: 'The rules for using Trekkerz, booking treks through it, and posting content.',
    sections: [
      {
        heading: 'Who we are',
        blocks: [
          `Trekkerz is run by ${c.legalName}, ${c.address} ("we", "us"). By using Trekkerz you agree to these terms, our Privacy policy and our Cancellation and refund policy.`,
        ],
      },
      {
        heading: 'What Trekkerz is, and is not',
        blocks: [
          'Trekkerz is an independent guide and booking platform for multi-day treks. Treks are run by the independent operators listed on the site. We are not a tour operator: the operator you book is responsible for running the trek, including guides, permits, camps, food, safety equipment and decisions on the mountain.',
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
          'When you book a departure, your agreement for the trek is with the operator. Seats are held for 15 minutes while you pay. You pay a deposit or the full price through our payment partner, Razorpay; we keep our commission and pass the rest to the operator. Any balance is paid directly to the operator, as they instruct, and is governed by their terms.',
          'Prices are set by operators and shown in Indian rupees, including any taxes the operator charges. Cancellations and refunds are covered by our Cancellation and refund policy.',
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
          'Operators provide their own safety disclosures; anything they leave blank is shown as "Not disclosed". We check operator licences before they can take bookings, but we do not supervise their treks. Operator ranking never depends on payment, and sponsored listings are labelled.',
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
          `${c.legalName}, ${c.address}, decides how your personal data is used (the "data fiduciary" under India’s Digital Personal Data Protection Act, 2023). Contact us at ${c.privacyEmail}.`,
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
              'Technical data: sign-in cookies, and server logs (including IP addresses) kept for security. When you follow a gear partner link we store a daily-changing, salted hash of your IP address and browser, never the address itself.',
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
              'To make bookings: we share the trekker names and ages, your contact number and the emergency contact with the operator you book.',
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
          `You can ask to see, correct or delete your personal data, withdraw consent, or nominate someone to act for you, by writing to ${c.privacyEmail}. You can edit your profile and logbook, and delete your account, yourself in your account. If you are not satisfied with our answer, contact our grievance officer, ${c.grievanceOfficer} (${c.grievanceEmail}), and then the Data Protection Board of India.`,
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
    description: 'How cancellations and refunds work for treks booked through Trekkerz.',
    sections: [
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
          `Email ${c.supportEmail}. If you are not satisfied with our answer, contact our grievance officer, ${c.grievanceOfficer} (${c.grievanceEmail}).`,
        ],
      },
    ],
  };
}
