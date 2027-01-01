// What the weather is, from its WMO code (open-meteo's `weather_code`).

export const weatherWord = (code: number) =>
    code === 0 ? "clear" : code <= 2 ? "partly cloudy" : code === 3 ? "overcast" : code <= 48 ? "fog" : code <= 57 ? "drizzle"
        : code <= 67 ? "rain" : code <= 77 ? "snow" : code <= 82 ? "showers" : code <= 86 ? "snow" : "thunderstorms";
