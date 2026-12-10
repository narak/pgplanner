export interface Coordinates {
  lat: number;
  lon: number;
}

export interface Origin extends Coordinates {
  label: string;
}

export function validCoordinates({ lat, lon }: Coordinates): boolean {
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
}

export function distanceKm(from: Coordinates, to: Coordinates): number {
  const radians = Math.PI / 180;
  const a = Math.sin((to.lat - from.lat) * radians / 2) ** 2
    + Math.cos(from.lat * radians) * Math.cos(to.lat * radians)
    * Math.sin((to.lon - from.lon) * radians / 2) ** 2;
  return 6371.0088 * 2 * Math.asin(Math.sqrt(Math.min(1, a)));
}

export async function lookupOrigins(input: string, country: string): Promise<Origin[]> {
  if (input.includes(',')) {
    const parts = input.split(',').map((part) => part.trim());
    const [lat, lon] = parts.map(Number);
    if (parts.length !== 2 || parts.some((part) => !/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(part))
      || !validCoordinates({ lat, lon })) {
      throw new Error('Enter latitude from −90 to 90 and longitude from −180 to 180.');
    }
    return [{ lat, lon, label: `${lat}, ${lon}` }];
  }

  if (!/^[a-z]{2}$/i.test(country)) throw new Error('Enter a two-letter country code.');
  if (!/^[a-z0-9][a-z0-9 -]{0,15}$/i.test(input)) throw new Error('Enter a postal code or coordinates separated by a comma.');

  const response = await fetch(
    `https://api.zippopotam.us/${country.toLowerCase()}/${encodeURIComponent(input.toUpperCase())}`,
    { signal: AbortSignal.timeout(8000) },
  );
  if (response.status === 404) throw new Error('Postal code not found. Check the country and code, or enter coordinates.');
  if (!response.ok) throw new Error('Postal lookup is unavailable. Try again or enter coordinates.');

  const data = await response.json() as { places?: Array<{
    latitude: string; longitude: string; 'place name': string; state: string;
  }> };
  const origins = (data.places ?? []).flatMap((place) => {
    const lat = Number(place.latitude);
    const lon = Number(place.longitude);
    if (!place.latitude || !place.longitude || !validCoordinates({ lat, lon })) return [];
    const label = [place['place name'], place.state, input.toUpperCase()].filter(Boolean).join(', ');
    return [{ lat, lon, label }];
  });
  if (origins.length === 0) throw new Error('No coordinates found for this postal code.');
  return origins;
}
