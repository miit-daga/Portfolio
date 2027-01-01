/** Hands the visitor a file made here, to keep under `name`. */
export function downloadBlob(blob: Blob, name: string) {
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: name });
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
