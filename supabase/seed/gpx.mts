type Waypoint = [lat: number, lon: number, ele: number];

/** Densify waypoints into a smooth-looking track with linear interpolation (deterministic). */
export function densify(waypoints: Waypoint[], stepsPerSegment = 12): Waypoint[] {
  const points: Waypoint[] = [];
  for (let i = 0; i < waypoints.length - 1; i++) {
    const [lat1, lon1, ele1] = waypoints[i];
    const [lat2, lon2, ele2] = waypoints[i + 1];
    for (let s = 0; s < stepsPerSegment; s++) {
      const t = s / stepsPerSegment;
      points.push([
        round(lat1 + (lat2 - lat1) * t, 6),
        round(lon1 + (lon2 - lon1) * t, 6),
        Math.round(ele1 + (ele2 - ele1) * t),
      ]);
    }
  }
  points.push(waypoints[waypoints.length - 1]);
  return points;
}

function round(value: number, digits: number) {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}

const escapeXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function toGpx(name: string, points: Waypoint[]): string {
  const trkpts = points
    .map(([lat, lon, ele]) => `      <trkpt lat="${lat}" lon="${lon}"><ele>${ele}</ele></trkpt>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Trekkerz seed" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${escapeXml(name)}</name>
    <desc>Sample data, verify before publishing. Approximate route for development only; do not navigate with it.</desc>
  </metadata>
  <trk>
    <name>${escapeXml(name)}</name>
    <trkseg>
${trkpts}
    </trkseg>
  </trk>
</gpx>
`;
}

export function toGeoJson(name: string, points: Waypoint[]) {
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name, sample: true },
        geometry: {
          type: 'LineString',
          coordinates: points.map(([lat, lon, ele]) => [lon, lat, ele]),
        },
      },
    ],
  };
}
