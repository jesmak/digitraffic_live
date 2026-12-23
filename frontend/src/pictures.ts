/** A picture to load. Two addresses of the same picture have the same key, as Home Assistant's change every few minutes. */
export interface Wanted {
    key: string;
    url: string;
}

interface Slot {
    wanted?: Wanted;
    /** The picture loaded last, which stays until the next one has loaded. */
    shown?: { key: string; image: HTMLImageElement };
    loading?: string;
    failed?: Wanted;
}

/**
 * Loads each view's pictures one at a time. While one is on its way only the newest wish waits, so dragging the timeline
 * shows pictures as they arrive and skips those it has passed. The element that was loaded is the one shown, as drawing
 * its address again could fetch it again.
 */
export class Pictures {
    private readonly slots = new Map<string, Slot>();

    /** `changed` is called once a picture has loaded or failed. */
    constructor(private readonly changed: () => void) {}

    public want(view: string, wanted: Wanted): void {
        const slot = this.slots.get(view) ?? {};
        this.slots.set(view, slot);
        slot.wanted = wanted;
        // A picture that failed is tried again once it has another address, as its access token may have run out.
        if (slot.failed && (slot.failed.key !== wanted.key || slot.failed.url !== wanted.url)) {
            slot.failed = undefined;
        }
        this.load(slot);
    }

    public shown(view: string): HTMLImageElement | undefined {
        return this.slots.get(view)?.shown?.image;
    }

    public failed(view: string): boolean {
        return this.slots.get(view)?.failed !== undefined;
    }

    /** Whether the view has nothing on its way. */
    public settled(view: string): boolean {
        return this.slots.get(view)?.loading === undefined;
    }

    private load(slot: Slot): void {
        const { wanted } = slot;
        if (!wanted || slot.loading !== undefined || slot.shown?.key === wanted.key || slot.failed) {
            return;
        }
        slot.loading = wanted.key;
        const image = new Image();
        const done = () => {
            slot.loading = undefined;
            this.load(slot);
            this.changed();
        };
        image.onload = () => {
            slot.shown = { key: wanted.key, image };
            done();
        };
        image.onerror = () => {
            if (slot.wanted?.key === wanted.key) {
                slot.failed = wanted;
            }
            done();
        };
        // The pictures' server is not told which Home Assistant asks.
        image.referrerPolicy = "no-referrer";
        image.alt = "";
        image.draggable = false;
        image.src = wanted.url;
    }
}
