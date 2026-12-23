import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { HomeAssistant } from "../src/hass";
import type { RoadCamerasCard } from "../src/road-cameras-card";
import type { RoadCamerasCardEditor } from "../src/road-cameras-editor";
import "../src/road-cameras-card";
import { NEWEST, cameraHass, pictures } from "./camera-fixtures";
import { FakeImage } from "./fake-image";

const VIEWS = ["image.a_north", "image.a_south", "image.b"];
const TYPE = "custom:road-cameras-card";

/** Answers the integration's command with a day of pictures of every view of the camera asked about. */
function answering(hass: HomeAssistant): ReturnType<typeof vi.fn> {
    const command = vi.fn(async ({ entity_id }: Record<string, unknown>) => {
        const camera = hass.entities![entity_id as string]!.device_id;
        const views = Object.values(hass.entities!).filter((entry) => entry!.device_id === camera);
        return { pictures: Object.fromEntries(views.map((entry) => [entry!.entity_id, pictures(entry!.entity_id)])) };
    });
    hass.callWS = command as HomeAssistant["callWS"];
    return command;
}

async function make(hass: HomeAssistant, config: Record<string, unknown> = { entities: VIEWS }): Promise<RoadCamerasCard> {
    const card = document.createElement("road-cameras-card");
    card.setConfig({ type: TYPE, entities: [], ...config });
    card.hass = hass;
    document.body.append(card);
    await card.updateComplete;
    return card;
}

const all = (card: RoadCamerasCard, selector: string) => [...card.renderRoot.querySelectorAll<HTMLElement>(selector)];
const one = (card: RoadCamerasCard, selector: string) => all(card, selector)[0];
const texts = (card: RoadCamerasCard, selector: string) =>
    all(card, selector).map((element) => element.textContent!.replace(/\s+/g, " ").trim());

/** Lets the command's answer in, loads the pictures asked for and draws the card. */
async function settle(card: RoadCamerasCard): Promise<void> {
    await vi.advanceTimersByTimeAsync(0);
    await card.updateComplete;
    FakeImage.loadAll();
    await card.updateComplete;
}

async function press(card: RoadCamerasCard, key: string, selector = ".knob"): Promise<void> {
    one(card, selector).dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, composed: true, cancelable: true }));
    await settle(card);
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NEWEST * 1000 + 5 * 60_000);
    FakeImage.install();
});

afterEach(() => {
    document.body.replaceChildren();
    vi.useRealTimers();
});

describe("the newest pictures", () => {
    it("come through Home Assistant, and nothing is asked of the integration", async () => {
        const hass = cameraHass();
        const command = answering(hass);
        const card = await make(hass);
        await settle(card);
        expect(all(card, ".grid > .picture img")).toHaveLength(3);
        expect(FakeImage.asked().every((url) => url.startsWith("/api/image_proxy/"))).toBe(true);
        expect(command).not.toHaveBeenCalled();
    });

    it("are loaded again when a new one is taken, but not when only the access token changes", async () => {
        const card = await make(cameraHass(), { entities: ["image.b"] });
        await settle(card);
        const entity_picture = "/api/image_proxy/image.b?token=2";
        card.hass = cameraHass({ "image.b": { attributes: { entity_picture } } });
        await settle(card);
        expect(FakeImage.made).toHaveLength(1);
        card.hass = cameraHass({ "image.b": { state: "2026-12-23T12:10:00Z", attributes: { entity_picture } } });
        await settle(card);
        expect(FakeImage.asked()[1]).toBe(`${entity_picture}&state=2026-12-23T12%3A10%3A00Z`);
    });

    it("tell their age once they are old", async () => {
        const state = (hours: number) => new Date((NEWEST - hours * 3600) * 1000).toISOString();
        const card = await make(cameraHass({ "image.b": { state: state(3) }, "image.a_north": { state: state(1) } }));
        expect(texts(card, ".old")).toEqual(["3 h ago"]);
    });

    it("say why there is none", async () => {
        const hass = cameraHass({ "image.b": { state: "unavailable" } });
        const card = await make(hass, { entities: ["image.b", "image.gone", "image.other", { entity: "image.gone2", name: "Mine" }] });
        expect(texts(card, ".none .look-ids-button ~ .look-ids")).toEqual(["image.gone", "image.other", "image.gone2"]);
        expect(texts(card, ".none > span").map((text) => text.replace(/ image\..*/, ""))).toEqual([
            "No new pictures",
            "Camera not found",
            "Not a road camera's picture",
            "Camera not found",
        ]);
        // A missing entity has no name but the one the configuration gives, never its id.
        expect(texts(card, ".plate")).toEqual(["Road 2 Example, Hill", "Mine"]);
        expect(all(card, "button.picture")).toHaveLength(1);
    });
});

describe("the timeline", () => {
    it("asks each camera once, and shows the pictures nearest to the time as small ones", async () => {
        const hass = cameraHass();
        const command = answering(hass);
        const card = await make(hass);
        await settle(card);
        await press(card, "PageDown");
        await press(card, "ArrowLeft");
        expect(command).toHaveBeenCalledTimes(2);
        expect(one(card, ".time").textContent).toBe("10:50 AM");
        expect(all(card, "img").map((image) => (image as HTMLImageElement).src)).toEqual(
            VIEWS.map((view) => `https://example.com/${view}.jpg?versionId=137&thumbnail=true`),
        );
        expect(one(card, ".now").getAttribute("aria-pressed")).toBe("false");
    });

    it("goes back to the newest pictures at its end, with Now, and by itself after a while", async () => {
        const hass = cameraHass();
        answering(hass);
        const card = await make(hass);
        const live = () => one(card, ".now").getAttribute("aria-pressed") === "true";
        await press(card, "Home");
        expect(live()).toBe(false);
        await press(card, "End");
        expect(live()).toBe(true);
        await press(card, "Home");
        one(card, ".now").click();
        await card.updateComplete;
        expect(live()).toBe(true);
        await press(card, "Home");
        await vi.advanceTimersByTimeAsync(5 * 60_000);
        await card.updateComplete;
        expect(live()).toBe(true);
    });

    it("moves with a mouse at once, and with a touch only once it goes sideways", async () => {
        const hass = cameraHass();
        answering(hass);
        const card = await make(hass);
        const track = one(card, ".track");
        track.getBoundingClientRect = () => ({ left: 0, width: 144 }) as DOMRect;
        track.setPointerCapture = () => undefined;
        const send = async (type: string, clientX: number, pointerType: string) => {
            track.dispatchEvent(new PointerEvent(type, { clientX, pointerType, pointerId: 1, button: 0, bubbles: true }));
            await card.updateComplete;
        };
        const time = () => one(card, ".time").textContent;
        await send("pointerdown", 72, "touch");
        await send("pointermove", 75, "touch");
        await send("lostpointercapture", 75, "touch");
        expect(time()).toBe("12:00 PM");
        expect(hass.callWS).not.toHaveBeenCalled();
        await send("pointerdown", 72, "touch");
        await send("pointermove", 78, "touch");
        expect(time()).toBe("1:00 AM");
        await send("lostpointercapture", 78, "touch");
        // A tap.
        await send("pointerdown", 72, "touch");
        await send("pointerup", 72, "touch");
        await send("lostpointercapture", 72, "touch");
        expect(time()).toBe("12:00 AM");
        await send("pointerdown", 0, "mouse");
        expect(time()).toBe("12:00 PM");
        expect(one(card, ".knob").style.left).toBe("0.000%");
    });

    it("plays through the day, waiting for the pictures of each step", async () => {
        const hass = cameraHass();
        answering(hass);
        const card = await make(hass);
        await settle(card);
        one(card, ".line .round").click();
        await vi.advanceTimersByTimeAsync(1000);
        await card.updateComplete;
        const start = "12:00 PM";
        expect(one(card, ".time").textContent).toBe(start);
        await settle(card);
        await vi.advanceTimersByTimeAsync(200);
        await card.updateComplete;
        expect(one(card, ".time").textContent).toBe("12:10 PM");
        // To the end of the day, where it stops at the newest pictures.
        await press(card, "End");
        await press(card, "ArrowLeft");
        await press(card, "ArrowLeft");
        one(card, ".line .round").click();
        for (let step = 0; step < 3; step++) {
            await settle(card);
            await vi.advanceTimersByTimeAsync(200);
        }
        await card.updateComplete;
        expect(one(card, ".now").getAttribute("aria-pressed")).toBe("true");
        expect(one(card, ".line .round").getAttribute("aria-label")).toBe("Play");
    });

    it("reads the history again after a new picture, and keeps the last one when that fails", async () => {
        const hass = cameraHass();
        const command = answering(hass);
        const card = await make(hass, { entities: ["image.b"] });
        await press(card, "PageDown");
        const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
        command.mockRejectedValue({ code: "home_assistant_error" });
        card.hass = { ...cameraHass({ "image.b": { state: "2026-12-23T12:10:00Z" } }), callWS: hass.callWS };
        await settle(card);
        expect(command).toHaveBeenCalledTimes(2);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(one(card, ".rail-failed")).toBeUndefined();
        expect(all(card, "img")).toHaveLength(1);
    });

    it("says when the history can't be read, stays on the newest pictures, and tries again with Play", async () => {
        const hass = cameraHass();
        const command = answering(hass);
        command.mockRejectedValueOnce({}).mockRejectedValueOnce({});
        const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
        const card = await make(hass);
        await press(card, "Home");
        expect(texts(card, ".rail-failed")).toEqual(["Earlier pictures could not be loaded"]);
        expect(one(card, ".now").getAttribute("aria-pressed")).toBe("true");
        expect(warn).toHaveBeenCalledTimes(2);
        one(card, ".line .round").click();
        await settle(card);
        expect(one(card, ".rail-failed")).toBeUndefined();
        expect(one(card, ".time").textContent).toBe("12:00 PM");
    });

    it("asks a camera that failed again with Play, but not on every move", async () => {
        const hass = cameraHass();
        const command = answering(hass);
        const answer = command.getMockImplementation() as (message: Record<string, unknown>) => Promise<unknown>;
        command.mockImplementation(async (message) => {
            if (message.entity_id === "image.b") {
                throw { code: "home_assistant_error" };
            }
            return answer(message);
        });
        vi.spyOn(console, "warn").mockImplementation(() => undefined);
        const card = await make(hass);
        await press(card, "PageDown");
        for (const key of ["ArrowLeft", "ArrowLeft", "ArrowRight"]) {
            one(card, ".knob").dispatchEvent(new KeyboardEvent("keydown", { key }));
            await card.updateComplete;
            expect(texts(card, ".none")).toEqual(["No picture"]);
            await settle(card);
        }
        expect(command).toHaveBeenCalledTimes(2);
        command.mockImplementation(answer);
        one(card, ".line .round").click();
        await settle(card);
        expect(command).toHaveBeenCalledTimes(3);
        expect(all(card, "img")).toHaveLength(3);
    });

    it("stays in the past while the views are looked at", async () => {
        const hass = cameraHass();
        answering(hass);
        const card = await make(hass);
        const live = () => one(card, ".now").getAttribute("aria-pressed");
        await press(card, "PageDown");
        await vi.advanceTimersByTimeAsync(4 * 60_000);
        all(card, "button.picture")[0].click();
        await vi.advanceTimersByTimeAsync(4 * 60_000);
        await press(card, "Escape", ".enlarged");
        await vi.advanceTimersByTimeAsync(4 * 60_000);
        await card.updateComplete;
        expect(live()).toBe("false");
        await vi.advanceTimersByTimeAsync(60_000);
        await card.updateComplete;
        expect(live()).toBe("true");
    });

    it("says a camera has no picture from the time", async () => {
        const hass = cameraHass();
        const command = answering(hass);
        command.mockImplementation(async () => ({ pictures: { "image.b": pictures("image.b").slice(100) } }));
        const card = await make(hass, { entities: ["image.b"] });
        await press(card, "Home");
        expect(texts(card, ".none")).toEqual(["No picture"]);
        await press(card, "PageDown");
        await press(card, "End");
        expect(all(card, "img")).toHaveLength(1);
    });
});

describe("an enlarged picture", () => {
    const six = ["image.a_north", "image.a_south", "image.a_surface", "image.b", "image.c", "image.d"];

    it("takes the grid's place at the same height, with the camera's other views as pills", async () => {
        const hass = cameraHass();
        answering(hass);
        const card = await make(hass, { entities: six });
        const height = one(card, "ha-card").style.height;
        all(card, "button.picture")[1].click();
        await settle(card);
        expect(one(card, "ha-card").style.height).toBe(height);
        expect(one(card, ".grid")).toBeUndefined();
        expect(texts(card, ".views .look-pill")).toEqual(["Northbound", "Southbound", "Road surface"]);
        expect(texts(card, ".views .on")).toEqual(["Southbound"]);
        expect(texts(card, ".plate")).toEqual(["Road 1 Example, Bridge"]);
        expect(card.shadowRoot!.activeElement).toBe(one(card, ".corner"));
        all(card, ".views .look-pill")[2].click();
        await card.updateComplete;
        expect(texts(card, ".views .on")).toEqual(["Road surface"]);
        await press(card, "Escape", ".enlarged");
        expect(one(card, ".grid")).toBeDefined();
    });

    it("gives the focus back to the tile it was opened from, whichever view was looked at last", async () => {
        const hass = cameraHass();
        answering(hass);
        const card = await make(hass);
        all(card, "button.picture")[1].click();
        await settle(card);
        expect(texts(card, ".views .look-pill")[2]).toBe("Road surface");
        all(card, ".views .look-pill")[2].click();
        await settle(card);
        await press(card, "Escape", ".enlarged");
        expect((card.shadowRoot!.activeElement as HTMLElement | null)?.dataset.view).toBe("image.a_south");
    });

    it("leaves the grid's other cameras unasked until the grid is back", async () => {
        const hass = cameraHass();
        const command = answering(hass);
        const card = await make(hass);
        all(card, "button.picture")[0].click();
        await settle(card);
        await press(card, "PageDown");
        expect(command.mock.calls.map(([message]) => message.entity_id)).toEqual(["image.a_north"]);
        await press(card, "Escape", ".enlarged");
        expect(command.mock.calls.map(([message]) => message.entity_id)).toEqual(["image.a_north", "image.b"]);
        expect(all(card, "img")).toHaveLength(3);
    });

    it("is loaded whole once the timeline has stood still", async () => {
        const hass = cameraHass();
        answering(hass);
        const card = await make(hass, { entities: six });
        all(card, "button.picture")[0].click();
        await settle(card);
        await press(card, "ArrowLeft");
        const src = () => (one(card, "img") as HTMLImageElement).src;
        expect(src()).toBe("https://example.com/image.a_north.jpg?versionId=143&thumbnail=true");
        await vi.advanceTimersByTimeAsync(400);
        await settle(card);
        expect(src()).toBe("https://example.com/image.a_north.jpg?versionId=143");
    });

    it("tells the time, how long ago it was, and the day's light", async () => {
        const hass = cameraHass();
        answering(hass);
        const card = await make(hass, { entities: six });
        all(card, "button.picture")[0].click();
        await settle(card);
        expect(texts(card, ".ago")).toEqual(["Newest picture"]);
        await press(card, "PageDown");
        expect(texts(card, ".ago")).toEqual(["1 h 5 min ago"]);
        // The window ends at noon, so the night is what it has whole: Helsinki's, in UTC as the tests run.
        expect(texts(card, ".light")[0]).toMatch(/^1:1\d PM–7:2\d AM$/);
        expect(all(card, ".day")).toHaveLength(2);
    });

    it("is what a card of one view always shows, without a way back", async () => {
        const hass = cameraHass();
        answering(hass);
        const card = await make(hass, { entities: [{ entity: "image.a_north", name: "Mine" }] });
        await settle(card);
        expect(texts(card, ".plate")).toEqual(["Mine"]);
        expect(one(card, ".corner")).toBeUndefined();
        all(card, ".views .look-pill")[1].click();
        await card.updateComplete;
        expect(texts(card, ".plate")).toEqual(["Road 1 Example, Bridge"]);
        await press(card, "Escape", ".enlarged");
        expect(texts(card, ".views .on")).toEqual(["Southbound"]);
    });

    it("has no pills when the camera has one view", async () => {
        const card = await make(cameraHass(), { entities: ["image.b"] });
        expect(one(card, ".views")).toBeUndefined();
    });
});

describe("the configuration", () => {
    it("must be a list of entities", () => {
        const card = document.createElement("road-cameras-card");
        for (const entities of ["image.b", [{ name: "x" }], [5]]) {
            expect(() => card.setConfig({ type: TYPE, entities } as never)).toThrow("Invalid configuration");
        }
    });

    it("asks for cameras while it has none", async () => {
        const card = await make(cameraHass(), { entities: undefined });
        expect(one(card, ".look-message").textContent).toContain("Add the road cameras");
    });

    it("says so in the middle, without the timeline, when none of its views is a road camera's", async () => {
        const card = await make(cameraHass(), { entities: ["image.gone", "image.other"] });
        expect(one(card, ".look-middle").textContent).toContain("Camera not found");
        expect(texts(card, ".look-ids div")).toEqual(["image.gone", "image.other"]);
        expect([one(card, ".line"), one(card, ".picture")]).toEqual([undefined, undefined]);
        expect(texts(card, ".look-title")).toEqual(["Road cameras"]);
    });

    it("has a header unless both its title and icon are taken away", async () => {
        expect(texts(await make(cameraHass()), ".look-title")).toEqual(["Road cameras"]);
        const iconOnly = await make(cameraHass(), { entities: VIEWS, title: " " });
        expect([one(iconOnly, ".look-disc"), texts(iconOnly, ".look-title")]).toEqual([expect.anything(), [""]]);
        expect(one(await make(cameraHass(), { entities: VIEWS, title: " ", icon: "" }), ".look-header")).toBeUndefined();
    });

    it("holds the card to the rows of its views", async () => {
        const card = await make(cameraHass());
        expect(card.getGridOptions()).toEqual({ columns: 12, min_columns: 12, max_columns: 12, rows: 6, min_rows: 6, max_rows: 6 });
        expect(one(card, "ha-card").style.height).toBe("376px");
        card.layout = "grid";
        await card.updateComplete;
        expect(one(card, "ha-card").style.height).toBe("100%");
    });

    it("starts from cameras there are", () => {
        const { getStubConfig } = customElements.get("road-cameras-card") as typeof RoadCamerasCard;
        expect(getStubConfig(cameraHass())).toEqual({ entities: ["image.a_north", "image.a_south", "image.a_surface", "image.b"] });
        expect(getStubConfig()).toEqual({ entities: [] });
    });
});

describe("the editor", () => {
    async function edit(config: Record<string, unknown>, value: Record<string, unknown>): Promise<unknown> {
        const editor = document.createElement("road-cameras-card-editor") as RoadCamerasCardEditor;
        editor.setConfig({ type: TYPE, entities: [], ...config });
        editor.hass = cameraHass();
        document.body.append(editor);
        await editor.updateComplete;
        const changed = vi.fn();
        editor.addEventListener("config-changed", (event) => changed((event as CustomEvent).detail.config));
        const form = editor.renderRoot.querySelector("ha-form") as HTMLElement & { data: Record<string, unknown> };
        form.dispatchEvent(new CustomEvent("value-changed", { detail: { value: { ...form.data, ...value } } }));
        vi.advanceTimersByTime(1000);
        return changed.mock.calls[0][0];
    }

    it("writes a view without a name as its entity id, and leaves out what is the default", async () => {
        const entities = [{ entity: "image.b" }, { entity: "image.a_north", name: "Mine" }];
        expect(await edit({ title: "Old" }, { title: "", entities })).toEqual({
            type: TYPE,
            entities: ["image.b", { entity: "image.a_north", name: "Mine" }],
        });
    });

    it("keeps an emptied icon, as that is none", async () => {
        expect(await edit({ entities: ["image.b"] }, { icon: undefined })).toEqual({ type: TYPE, entities: ["image.b"], icon: "" });
    });
});
