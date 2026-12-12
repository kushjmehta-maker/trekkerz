import type { TrekDetail, TrekSummary } from './types';

/** Treks with sample data stay out of search engines until a human has verified them. */
export function isIndexable(trek: Pick<TrekSummary, 'isSample'>): boolean {
  return !trek.isSample;
}

/** JSON for a <script type="application/ld+json">, with "<" escaped so content cannot close the tag. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function breadcrumbJsonLd(items: Array<{ name: string; url: string }>) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: item.name, item: item.url })),
  };
}

export function trekJsonLd(trek: TrekDetail, siteUrl: string) {
  const url = `${siteUrl}/treks/${trek.slug}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'TouristAttraction',
        '@id': `${url}#place`,
        name: trek.name,
        description: trek.summary,
        url,
        ...(trek.startLngLat
          ? {
              geo: {
                '@type': 'GeoCoordinates',
                longitude: trek.startLngLat[0],
                latitude: trek.startLngLat[1],
              },
            }
          : {}),
        containedInPlace: { '@type': 'AdministrativeArea', name: trek.regionName },
      },
      {
        '@type': 'TouristTrip',
        '@id': `${url}#trip`,
        name: `${trek.name} trek`,
        description: trek.summary,
        url,
        touristType: 'Trekkers',
        ...(trek.days.length
          ? {
              itinerary: {
                '@type': 'ItemList',
                numberOfItems: trek.days.length,
                itemListElement: trek.days.map((day) => ({
                  '@type': 'ListItem',
                  position: day.dayNumber,
                  name: `Day ${day.dayNumber}: ${day.title}`,
                  ...(day.description ? { description: day.description } : {}),
                })),
              },
            }
          : {}),
      },
      breadcrumbJsonLd([
        { name: 'Treks', url: `${siteUrl}/treks` },
        { name: trek.regionName, url: `${siteUrl}/regions/${trek.regionSlug}` },
        { name: trek.name, url },
      ]),
    ],
  };
}
