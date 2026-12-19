/** One photo or short clip in a trek story, as written by scripts/trek-media.mts. */
export interface StoryItem {
  id: string;
  kind: 'photo' | 'clip';
  src: string;
  thumb: string;
  /** First frame of a clip, shown before and instead of the video. */
  poster: string | null;
  width: number;
  height: number;
  takenAt: string;
  /** Itinerary day number. */
  day: number;
  lat: number;
  lng: number;
  altM: number;
  /** "gps" when the camera or drone recorded the position; "approx" when placed by time along the day's route. */
  location: 'gps' | 'approx';
  capture: 'drone' | 'phone';
  caption: string;
  durationS: number | null;
}

export interface StoryChapter {
  day: number;
  title: string;
  /** One or two sentences in the voice of someone who walked it. */
  note: string;
}

export interface TrekStory {
  slug: string;
  /** Who took the photos and when, shown as the credit line. */
  credit: string;
  /** Item used as the full-bleed hero. */
  heroId: string;
  chapters: StoryChapter[];
  items: StoryItem[];
}

export function storyChapters(story: TrekStory) {
  return story.chapters
    .map((chapter) => ({ ...chapter, items: story.items.filter((item) => item.day === chapter.day) }))
    .filter((chapter) => chapter.items.length > 0);
}
