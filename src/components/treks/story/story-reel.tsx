'use client';

import { cn } from 'cn';
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useFullscreenElement, useFullscreenEnabled, useReducedMotion, useSaveData } from '@/hooks/use-media-prefs';
import { t } from '@/lib/i18n';
import type { StoryChapter, StoryItem } from '@/lib/treks/story';
import { ownScale, ridgeShape } from '../ridge';
import { useStory } from './story-context';

const PHOTO_MS = 5500;
const HOLD_MS = 220;

const altitude = new Intl.NumberFormat('en-IN');
const when = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'Asia/Kolkata',
});

interface Props {
  name: string;
  chapters: StoryChapter[];
  credit: string;
}

/**
 * The trek as a short, tappable story: photos drift slowly, clips play muted, and a ridge drawn
 * from where each frame was taken shows how high you are. Autoplays only once in view, never with
 * reduced motion, and loads only the current and neighbouring frames.
 */
export function StoryReel({ name, chapters, credit }: Props) {
  const story = useStory();
  if (!story) throw new Error('StoryReel needs a StoryProvider');
  const { items, index, setIndex, request } = story;

  const reducedMotion = useReducedMotion();
  const saveData = useSaveData();
  const fullscreenEnabled = useFullscreenEnabled();
  const fullscreenElement = useFullscreenElement();

  const [playing, setPlaying] = useState(false);
  const [held, setHeld] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);
  const [player, setPlayer] = useState<HTMLDivElement | null>(null);
  const fills = useRef<Array<HTMLSpanElement | null>>([]);
  const videos = useRef<Array<HTMLVideoElement | null>>([]);
  const elapsed = useRef({ index: -1, ms: 0 });
  const holdTimer = useRef<number | null>(null);
  const wasHeld = useRef(false);

  const item = items[index];
  const last = items.length - 1;
  const chapter = chapters.find((c) => c.day === item.day);
  const running = playing && !held;
  const isFullscreen = fullscreenElement !== null && fullscreenElement === player;
  // With data saver on, clips show their poster for the clip's length instead of streaming.
  const playsVideo = (it: StoryItem) => it.kind === 'clip' && !saveData;

  // Start when the reel is mostly in view (once, and never with reduced motion); pause when it leaves.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    let started = false;
    let pausedByScroll = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio >= 0.45) {
          if (!started && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) setPlaying(true);
          else if (pausedByScroll) setPlaying(true);
          started = true;
          pausedByScroll = false;
        } else if (entry.intersectionRatio < 0.15) {
          setPlaying((p) => {
            if (p) pausedByScroll = true;
            return false;
          });
        }
      },
      { threshold: [0, 0.15, 0.45] },
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  // Something outside the reel picked a moment: bring the reel into view and hold on that frame.
  useEffect(() => {
    if (request === 0) return;
    sectionRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
    player?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new request should move focus
  }, [request, reducedMotion]);

  // Clips: play the current one from the start, pause the rest.
  useEffect(() => {
    videos.current.forEach((video, i) => {
      if (!video) return;
      if (i !== index) {
        video.pause();
        return;
      }
      if (elapsed.current.index !== index) video.currentTime = 0;
      if (running) video.play().catch(() => {});
      else video.pause();
    });
  }, [index, running]);

  // Progress: time for photos, playback position for clips. Advances at the end of each frame.
  useEffect(() => {
    if (elapsed.current.index !== index) elapsed.current = { index, ms: 0 };
    const fill = fills.current[index];
    const current = items[index];
    const video = playsVideo(current) ? videos.current[index] : null;
    const total = current.kind === 'clip' ? (current.durationS ?? 6) * 1000 : PHOTO_MS;
    const paint = (p: number) => {
      if (fill) fill.style.transform = `scaleX(${Math.min(1, p)})`;
    };
    paint(video && video.duration ? video.currentTime / video.duration : elapsed.current.ms / total);
    if (!running) return;

    let frame = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      elapsed.current.ms += now - prev;
      prev = now;
      const p = video ? (video.duration ? video.currentTime / video.duration : 0) : elapsed.current.ms / total;
      paint(p);
      if ((video && video.ended) || (!video && p >= 1)) {
        if (index < items.length - 1) setIndex(index + 1);
        else setPlaying(false);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // playsVideo depends only on saveData.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, running, items, setIndex, saveData]);

  const go = (i: number) => setIndex(Math.max(0, Math.min(last, i)));
  const togglePlay = () => {
    if (!playing && index === last && elapsed.current.ms > 0) {
      elapsed.current = { index: -1, ms: 0 };
      setIndex(0);
    }
    setPlaying(!playing);
  };
  const toggleFullscreen = () => {
    if (isFullscreen) document.exitFullscreen().catch(() => {});
    else player?.requestFullscreen().catch(() => {});
  };

  // Press and hold the frame to pause; a quick tap on the left third goes back, elsewhere forward.
  const onPointerDown = (event: React.PointerEvent) => {
    if (event.button !== 0) return;
    wasHeld.current = false;
    holdTimer.current = window.setTimeout(() => {
      wasHeld.current = true;
      setHeld(true);
    }, HOLD_MS);
  };
  const release = () => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
    if (wasHeld.current) setHeld(false);
  };
  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const tapped = holdTimer.current !== null && !wasHeld.current;
    release();
    if (!tapped) return;
    const box = event.currentTarget.getBoundingClientRect();
    go(event.clientX - box.left < box.width / 3 ? index - 1 : index + 1);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowLeft') go(index - 1);
    else if (event.key === 'ArrowRight') go(index + 1);
    else if (event.key === 'k' || (event.key === ' ' && event.target === event.currentTarget)) {
      event.preventDefault();
      togglePlay();
    } else return;
    event.preventDefault();
  };

  const alts = items.map((it) => it.altM);
  const ridge = ridgeShape(alts, 1000, 100, 0.03, ownScale(alts));
  const dot = ridge.points[index];
  const chapterStarts = chapters
    .map((c) => ({ ...c, at: items.findIndex((it) => it.day === c.day) }))
    .filter((c) => c.at >= 0);

  return (
    <section
      ref={sectionRef}
      id="story"
      aria-labelledby="story-title"
      className="story-band scroll-mt-24 py-14 md:py-20"
    >
      <div className="wrap grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <header className="space-y-3 lg:col-start-2 lg:row-start-1 lg:pt-2">
          <p className="text-xs font-medium tracking-[0.18em] text-[var(--story-quiet)] uppercase">{name}</p>
          <h2 id="story-title" className="text-section leading-[1.02] text-[var(--story-ink)]">
            {t('story.title')}
          </h2>
          <p className="max-w-[40ch] text-[var(--story-ink-2)]">{t('story.intro', { count: items.length })}</p>
        </header>

        <div
          ref={setPlayer}
          role="region"
          aria-roledescription={t('story.roleDescription')}
          aria-label={t('story.region', { name })}
          tabIndex={-1}
          onKeyDown={onKeyDown}
          className="flex min-w-0 flex-col gap-4 outline-none lg:col-start-1 lg:row-span-2 lg:row-start-1 [&:fullscreen]:bg-[var(--story-bg)] [&:fullscreen]:p-4"
        >
          <div
            className="story-stage relative aspect-[4/5] touch-manipulation overflow-hidden rounded-[var(--radius-big)] bg-black select-none sm:aspect-[16/10] [:fullscreen_&]:aspect-auto [:fullscreen_&]:flex-1 [:fullscreen_&]:rounded-[var(--radius-soft)]"
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
            onPointerCancel={release}
            onPointerLeave={release}
            onContextMenu={(e) => e.preventDefault()}
          >
            {items.map((it, i) => {
              const near = Math.abs(i - index) <= 1;
              const active = i === index;
              const portrait = it.height > it.width;
              return (
                <div
                  key={it.id}
                  aria-hidden={!active}
                  className={cn(
                    'absolute inset-0 transition-opacity duration-[900ms] ease-[var(--ease-in-out)]',
                    active ? 'z-10 opacity-100' : 'opacity-0',
                  )}
                >
                  {near ? (
                    <>
                      {portrait ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={it.thumb} alt="" className="absolute inset-0 size-full scale-125 object-cover opacity-55 blur-2xl" />
                      ) : null}
                      {playsVideo(it) ? (
                        <video
                          ref={(el) => {
                            videos.current[i] = el;
                          }}
                          src={it.src}
                          poster={it.poster ?? undefined}
                          muted
                          playsInline
                          preload={active ? 'auto' : 'metadata'}
                          disablePictureInPicture
                          aria-label={it.caption}
                          className={cn('absolute inset-0 size-full', portrait ? 'object-contain' : 'object-cover')}
                        />
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={it.kind === 'clip' ? (it.poster ?? it.thumb) : it.src}
                          alt={it.caption}
                          decoding="async"
                          className={cn(
                            'absolute inset-0 size-full',
                            portrait ? 'object-contain' : 'object-cover',
                            active && !reducedMotion ? 'story-drift' : null,
                          )}
                          style={
                            {
                              '--dx': i % 2 ? '-1.6%' : '1.6%',
                              '--dy': i % 3 ? '-1%' : '1%',
                              animationPlayState: running ? 'running' : 'paused',
                            } as React.CSSProperties
                          }
                        />
                      )}
                    </>
                  ) : null}
                </div>
              );
            })}

            {/* Story-style progress, with a wider gap where a new day starts. */}
            <ol className="pointer-events-none absolute inset-x-3 top-3 z-20 flex sm:inset-x-5 sm:top-4" aria-hidden="true">
              {items.map((it, i) => (
                <li
                  key={it.id}
                  className={cn('h-[3px] flex-1 overflow-hidden rounded-full bg-white/30', i > 0 && it.day !== items[i - 1].day ? 'ml-2' : 'ml-0.5', i === 0 && 'ml-0')}
                >
                  <span
                    ref={(el) => {
                      fills.current[i] = el;
                    }}
                    className="block h-full origin-left bg-white"
                    style={{ transform: `scaleX(${i < index ? 1 : 0})` }}
                  />
                </li>
              ))}
            </ol>

            <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-28 bg-gradient-to-b from-black/45 to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-4 pt-24 pb-4 sm:px-7 sm:pb-6">
              <div aria-live={running ? 'off' : 'polite'} aria-atomic="true" className="space-y-2.5 text-white">
                <p className="text-xs font-medium tracking-[0.16em] text-white/80 uppercase">
                  {t('story.day', { n: item.day })}
                  {chapter ? ` · ${chapter.title}` : ''}
                  <span className="sr-only">. {t('story.slide', { n: index + 1, total: items.length })}.</span>
                </p>
                <p key={item.id} className="story-caption max-w-[30ch] font-display text-2xl leading-[1.12] text-balance sm:text-[2rem]">
                  {item.caption}
                </p>
                <div className="flex flex-wrap items-end gap-x-5 gap-y-2 pt-1 text-sm text-white/85">
                  <p className="leading-none">
                    <span className="sr-only">{t('story.altitude')}: </span>
                    <Altimeter value={item.altM} reduced={reducedMotion} />
                  </p>
                  <p className="tabular-nums">
                    {t('map.coordinates', { lat: item.lat.toFixed(4), lng: item.lng.toFixed(4) })}
                  </p>
                  <p className="tabular-nums">{when.format(new Date(item.takenAt))}</p>
                  <p className="flex gap-1.5">
                    <span
                      title={item.location === 'gps' ? t('story.gpsHint') : t('story.approxHint')}
                      className={cn(
                        'rounded-full border px-2 py-0.5 text-xs',
                        item.location === 'gps' ? 'border-white/60' : 'border-dashed border-white/50',
                      )}
                    >
                      {item.location === 'gps' ? t('story.gps') : t('story.approx')}
                      <span className="sr-only">: {item.location === 'gps' ? t('story.gpsHint') : t('story.approxHint')}</span>
                    </span>
                    {item.capture === 'drone' ? (
                      <span className="rounded-full border border-white/60 px-2 py-0.5 text-xs">{t('story.drone')}</span>
                    ) : null}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Where you are on the walk: a ridge through the altitude of every frame. */}
          <div className="relative h-16 sm:h-20" aria-hidden="true">
            <svg viewBox="0 0 1000 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-hidden">
              <defs>
                <linearGradient id="story-ridge-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="var(--story-moss)" stopOpacity="0.55" />
                  <stop offset="1" stopColor="var(--story-moss)" stopOpacity="0" />
                </linearGradient>
                <clipPath id="story-ridge-walked">
                  <rect x="0" y="0" height="100" width={dot.x * 1000} className="transition-[width] duration-700 ease-[var(--ease-out)]" />
                </clipPath>
              </defs>
              <path d={ridge.area} fill="url(#story-ridge-fill)" />
              <path d={ridge.line} fill="none" stroke="var(--story-quiet)" strokeOpacity="0.5" strokeWidth="1" vectorEffect="non-scaling-stroke" />
              <path d={ridge.line} fill="none" stroke="var(--story-ink)" strokeWidth="2" vectorEffect="non-scaling-stroke" clipPath="url(#story-ridge-walked)" />
              {chapterStarts.slice(1).map((c) => (
                <line
                  key={c.day}
                  x1={ridge.points[c.at].x * 1000 - 8}
                  x2={ridge.points[c.at].x * 1000 - 8}
                  y1={0}
                  y2={100}
                  stroke="var(--story-quiet)"
                  strokeOpacity="0.35"
                  strokeDasharray="2 4"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </svg>
            {chapterStarts.map((c) => (
              <span
                key={c.day}
                className="absolute top-0 pl-1.5 text-[0.6875rem] font-medium tracking-wider text-[var(--story-quiet)] uppercase"
                style={{ left: `calc(${ridge.points[c.at].x * 100}% - 0.8%)` }}
              >
                D{c.day}
              </span>
            ))}
            <span
              className="absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--story-bg)] bg-[var(--story-ink)] shadow-[0_0_0_6px_color-mix(in_oklab,var(--story-ink)_18%,transparent)] transition-[left,top] duration-700 ease-[var(--ease-out)]"
              style={{ left: `${dot.x * 100}%`, top: `${dot.y * 100}%` }}
            />
          </div>

          <div className="flex items-center gap-2">
            <ReelButton label={t('story.previous')} onClick={() => go(index - 1)} disabled={index === 0}>
              <ChevronLeft aria-hidden="true" />
            </ReelButton>
            <ReelButton label={playing ? t('story.pause') : t('story.play')} onClick={togglePlay} primary>
              {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" className="translate-x-px" />}
            </ReelButton>
            <ReelButton label={t('story.next')} onClick={() => go(index + 1)} disabled={index === last}>
              <ChevronRight aria-hidden="true" />
            </ReelButton>
            <p className="ml-2 text-sm text-[var(--story-quiet)] tabular-nums" aria-hidden="true">
              {String(index + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}
            </p>
            {saveData ? <p className="ml-2 hidden text-xs text-[var(--story-quiet)] sm:block">{t('story.savedData')}</p> : null}
            {fullscreenEnabled ? (
              <ReelButton label={isFullscreen ? t('story.exitFullscreen') : t('story.fullscreen')} onClick={toggleFullscreen} className="ml-auto">
                {isFullscreen ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
              </ReelButton>
            ) : null}
          </div>
        </div>

        <nav aria-label={t('story.chapters')} className="lg:col-start-2 lg:row-start-2">
          <ol className="border-t border-[var(--story-rule)]">
            {chapterStarts.map((c) => {
              const current = c.day === item.day;
              return (
                <li key={c.day} className="border-b border-[var(--story-rule)]">
                  <button
                    type="button"
                    aria-current={current ? 'step' : undefined}
                    onClick={() => go(c.at)}
                    className="group grid w-full grid-cols-[2.75rem_minmax(0,1fr)] gap-x-3 py-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--story-ink)]"
                  >
                    <span className={cn('font-display text-lg tabular-nums', current ? 'text-[var(--story-ink)]' : 'text-[var(--story-quiet)]')}>
                      {String(c.day).padStart(2, '0')}
                    </span>
                    <span className="min-w-0 space-y-1">
                      <span className={cn('block font-medium', current ? 'text-[var(--story-ink)]' : 'text-[var(--story-ink-2)] group-hover:text-[var(--story-ink)]')}>
                        {c.title}
                      </span>
                      <span
                        className={cn(
                          'grid text-sm text-[var(--story-ink-2)] transition-[grid-template-rows,opacity] duration-500',
                          current ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
                        )}
                      >
                        <span className="overflow-hidden">{c.note}</span>
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="pt-4 text-xs text-[var(--story-quiet)]">{t('story.credit', { credit })}</p>
        </nav>
      </div>
    </section>
  );
}

function ReelButton({
  label,
  onClick,
  disabled,
  primary,
  className,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'inline-flex size-11 items-center justify-center rounded-full transition-[background-color,opacity,transform] active:scale-95 disabled:opacity-35 [&_svg]:size-5',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--story-ink)]',
        primary
          ? 'bg-[var(--story-ink)] text-[var(--story-bg)] hover:bg-white'
          : 'border border-[var(--story-rule)] text-[var(--story-ink)] hover:bg-white/10',
        className,
      )}
    >
      {children}
    </button>
  );
}

/** Altitude that rolls to the new value like an altimeter, instead of jumping. */
function Altimeter({ value, reduced }: { value: number; reduced: boolean }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);

  useEffect(() => {
    const start = from.current;
    from.current = value;
    if (reduced || start === value) {
      const frame = requestAnimationFrame(() => setShown(value));
      return () => cancelAnimationFrame(frame);
    }
    const t0 = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const f = Math.min(1, (now - t0) / 800);
      const eased = 1 - (1 - f) ** 3;
      setShown(Math.round(start + (value - start) * eased));
      if (f < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);

  return (
    <span className="font-display text-3xl tabular-nums sm:text-4xl">
      {altitude.format(shown)}
      <span className="ml-1 font-body text-base text-white/75">m</span>
    </span>
  );
}
