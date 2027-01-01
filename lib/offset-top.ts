/**
 * How far down the page an element sits, walked up the offsetParent chain: unlike
 * getBoundingClientRect, it leaves out the reveal animations' translateY.
 */
export function offsetTopOf(el: HTMLElement) {
    let y = 0;
    let node: HTMLElement | null = el;
    while (node) {
        y += node.offsetTop;
        node = node.offsetParent as HTMLElement | null;
    }
    return y;
}
