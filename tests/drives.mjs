// Isolated public town pairs, never a substitute for the dated itinerary.
export function sample(
  origin = 'atlanta',
  destination = 'kuttawa',
  date = '2026-12-18',
  departure = '2026-12-18T12:40:00-05:00',
) {
  const pins = {
    atlanta: ['Atlanta, GA', 33.75, -84.39],
    kuttawa: ['Kuttawa, KY', 37.06, -88.12],
    aurora: ['Aurora, CO', 39.73, -104.83],
    sandy: ['Sandy, UT', 40.56, -111.84],
    'kansas-city': ['Kansas City, MO', 39.1, -94.58, 'America/Chicago'],
    'blue-river': ['Blue River, BC', 52.11, -119.3, 'America/Vancouver'],
    kamloops: ['Kamloops, BC', 50.67, -120.34, 'America/Vancouver'],
  };
  const places = [origin, destination].map((id) => {
    const [name, lat, lon, timeZone] = pins[id];
    return {
      id,
      name,
      coordinates: [lat, lon],
      kind: 'waypoint',
      status: 'selected',
      coordinateNote: 'Public town reference',
      ...(timeZone && { timeZone }),
    };
  });
  const drive = { id: origin + '-' + destination, originId: origin, departure };
  return {
    schemaVersion: 1,
    tripId: 'qualification-only',
    revision: 1,
    updatedAt: '2026-12-18T00:00:00Z',
    source: 'Local test only',
    publishClass: 'approved-public',
    startDate: date,
    endDate: date,
    places,
    segments: [],
    days: [
      {
        date,
        status: 'selected',
        activities: [
          { type: 'travel', placeId: destination, title: 'Road model qualification', drive },
        ],
      },
    ],
    overview: {
      title: 'Test',
      subtitle: 'Test',
      sections: [],
      note: 'Test',
      charts: [{ id: 'c', title: 'Test', source: 'Test', note: 'Test', unit: 'mi', points: [] }],
      images: [
        { title: 'Test', file: 'Test.jpg', credit: 'Example', license: 'by/4.0', caption: 'Test' },
      ],
    },
  };
}
