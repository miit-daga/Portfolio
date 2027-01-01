// What the browser remembers: for good (`store`) or for the visit (`visit`). One that
// won't store anything just has nothing there.

const over = (area: () => Storage) => ({
    get(key: string) {
        try {
            return area().getItem(key);
        } catch {
            return null;
        }
    },
    set(key: string, value: string) {
        try {
            area().setItem(key, value);
        } catch {
            /* ignore */
        }
    },
});

export const store = over(() => localStorage);
export const visit = over(() => sessionStorage);
