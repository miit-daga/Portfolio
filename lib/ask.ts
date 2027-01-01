/** JSON from an address, or a throw: on a refusal, and when it takes too long. */
export async function ask<T>(url: string, ms = 15_000): Promise<T> {
    const r = await fetch(url, { signal: AbortSignal.timeout(ms) });
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    return (await r.json()) as T;
}
