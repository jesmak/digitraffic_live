type Made = HTMLImageElement & { asked: string; policyWhenAsked: string; answered: boolean };

/** Stands in for the browser's image loading, which happy-dom doesn't do: a test says when a picture has loaded. */
export class FakeImage {
    public static made: Made[] = [];

    /** Replaces `Image` with real elements that note the address they were asked to load. */
    public static install(): void {
        FakeImage.made = [];
        (globalThis as { Image: unknown }).Image = function () {
            const image = document.createElement("img") as Made;
            image.asked = "";
            image.answered = false;
            Object.defineProperty(image, "src", {
                get: () => image.asked,
                set: (url: string) => {
                    image.asked = url;
                    image.policyWhenAsked = image.referrerPolicy;
                },
            });
            FakeImage.made.push(image);
            return image;
        };
    }

    public static asked(): string[] {
        return FakeImage.made.map((image) => image.asked);
    }

    public static load(url: string): void {
        FakeImage.answer(FakeImage.last(url), "load");
    }

    public static fail(url: string): void {
        FakeImage.answer(FakeImage.last(url), "error");
    }

    /** Loads everything asked for that hasn't been answered yet, and what that leads to. */
    public static loadAll(): void {
        for (let image; (image = FakeImage.made.find(({ answered }) => !answered));) {
            FakeImage.answer(image, "load");
        }
    }

    private static answer(image: Made, type: "load" | "error"): void {
        image.answered = true;
        (type === "load" ? image.onload : image.onerror)?.call(image, new Event(type) as never);
    }

    private static last(url: string): Made {
        return FakeImage.made.filter((image) => image.asked === url).at(-1)!;
    }
}
