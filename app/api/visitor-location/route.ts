import { NextRequest, NextResponse } from 'next/server';
import { decoded } from '@/lib/visitor-place';

// Visitor geolocation for the Contact signal globe, read from the headers
// Vercel attaches to every request after IP-geolocating it at the edge. No
// third-party service involved, and only the coordinates and the city's name
// reach the client. The headers don't exist on localhost, so the globe falls
// back to its timezone-based estimate there.
export const dynamic = 'force-dynamic';

// Several parts of the page ask, so the visitor's own browser keeps the answer
// for ten minutes (private: never a shared cache, it's one visitor's place)
const headers = { 'Cache-Control': 'private, max-age=600' };

export async function GET(req: NextRequest) {
  const lat = parseFloat(req.headers.get('x-vercel-ip-latitude') ?? '');
  const lon = parseFloat(req.headers.get('x-vercel-ip-longitude') ?? '');
  const city = decoded(req.headers.get('x-vercel-ip-city'));

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return NextResponse.json({ lat: null, lon: null, city: null }, { headers });
  }
  return NextResponse.json({ lat, lon, city }, { headers });
}
