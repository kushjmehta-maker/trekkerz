import type { TrekStory } from '@/lib/treks/story';
import { items as buranGhati } from './buran-ghati.generated';

// Media lives in public/treks/<slug>/ and is built by scripts/trek-media.mts from the owner's own
// photos and drone footage. Chapter notes are written from that crossing; verify before publishing.
const stories: Record<string, TrekStory> = {
  'buran-ghati': {
    slug: 'buran-ghati',
    credit: 'Photos and drone footage from a June 2026 crossing',
    heroId: 'dhunda-valley',
    chapters: [
      {
        day: 2,
        title: 'Janglik to Dayara',
        note: 'Out of the village through fir and oak, then suddenly onto the Dayara meadows: the widest grass of the trek, with snow on every side.',
      },
      {
        day: 3,
        title: 'Dayara to Litham',
        note: 'An easy, rolling day into Litham, a flat camp in a cirque where meltwater streams braid together under snow-streaked walls.',
      },
      {
        day: 4,
        title: 'Chandranahan lakes',
        note: 'A day climb over moraine and old snow to the glacial tarns that feed the Pabbar. Turn back if the cloud comes down.',
      },
      {
        day: 5,
        title: 'Litham to Dhunda',
        note: 'Short and steep to the high camp at about 4,100 m. Rest, drink water and look at the pass you cross tomorrow.',
      },
      {
        day: 6,
        title: 'Over Buran Ghati to Munirang',
        note: 'A pre-dawn start up snow to the 4,583 m pass, a roped slide down the snow wall on the Kinnaur side, then a long walk down through birch.',
      },
    ],
    items: buranGhati,
  },
};

export function getTrekStory(slug: string): TrekStory | null {
  return stories[slug] ?? null;
}
