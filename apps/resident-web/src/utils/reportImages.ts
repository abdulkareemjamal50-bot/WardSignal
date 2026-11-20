export const ALL_REPORT_IMAGES = [
  '/images/awolowo-crater.jpg',
  '/images/wuse2-pothole.jpg',
  '/images/drainage.jpg',
  '/images/culvert-flood-erosion.jpg',
  '/images/ring-road-burst-pipe.jpg',
  '/images/streetlight.jpg',
  '/images/sabon-gari-fallen-streetlight.jpg',
  '/images/waste-sanitation.jpg',
  '/images/tejuosho-market-refuse.jpg',
  '/images/park-walkway-sinkhole.jpg',
  '/images/road-repair-crew.jpg',
  '/images/fixed-road.jpg',
];

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function getDistinctReportPhoto(
  categoryName?: string,
  seed?: string
): string {
  const n = (categoryName || '').toLowerCase();
  let pool: string[];

  if (n.includes('road') || n.includes('pothole') || n.includes('traffic')) {
    pool = ['/images/awolowo-crater.jpg', '/images/wuse2-pothole.jpg', '/images/road-repair-crew.jpg'];
  } else if (n.includes('drain') || n.includes('flood')) {
    pool = ['/images/drainage.jpg', '/images/culvert-flood-erosion.jpg'];
  } else if (n.includes('water') || n.includes('pipe')) {
    pool = ['/images/ring-road-burst-pipe.jpg', '/images/drainage.jpg'];
  } else if (n.includes('waste') || n.includes('refuse') || n.includes('sanitation')) {
    pool = ['/images/waste-sanitation.jpg', '/images/tejuosho-market-refuse.jpg'];
  } else if (n.includes('light') || n.includes('power') || n.includes('electric')) {
    pool = ['/images/streetlight.jpg', '/images/sabon-gari-fallen-streetlight.jpg'];
  } else if (n.includes('park') || n.includes('public') || n.includes('facilit')) {
    pool = ['/images/park-walkway-sinkhole.jpg', '/images/fixed-road.jpg'];
  } else {
    pool = ALL_REPORT_IMAGES;
  }

  const idx = seed ? hashString(seed) % pool.length : 0;
  return pool[idx];
}
