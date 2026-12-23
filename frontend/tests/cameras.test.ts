import { describe, expect, it } from "vitest";

import { DAY, STEP, hasFullTimeline, heightOf, nameOf, pictureAt, rowsOf, shortName, stepAt, viewsBeside, viewsOf } from "../src/cameras";
import type { Picture } from "../src/cameras";
import type { HassEntity, HomeAssistant } from "../src/hass";
import { cameraHass } from "./camera-fixtures";

const card = (count: number, more = {}) => ({
    type: "custom:road-cameras-card",
    entities: Array.from({ length: count }, (_, index) => `image.view_${index}`),
    ...more,
});
const BARE = { title: " ", icon: "" };

describe("viewsOf", () => {
    it("makes entity ids objects, and drops empty views and ones given twice", () => {
        expect(viewsOf(["image.a", { entity: "image.b", name: "B" }, { entity: "" }, "image.a", null as unknown as string])).toEqual([
            { entity: "image.a" },
            { entity: "image.b", name: "B" },
        ]);
        expect(viewsOf(undefined)).toEqual([]);
        expect(viewsOf("image.a" as unknown as string[])).toEqual([]);
    });
});

describe("the card's height", () => {
    it.each([
        [0, 6],
        [1, 6],
        [2, 7],
        [3, 6],
        [4, 6],
        [5, 7],
        [6, 7],
        [8, 9],
        [10, 10],
    ])("with %i views is %i rows", (count, rows) => {
        expect(rowsOf(card(count))).toBe(rows);
        expect(heightOf(card(count))).toBe(rows * 64 - 8);
    });

    it("is lower without the header, which is there with either a title or an icon", () => {
        expect(rowsOf(card(6, BARE))).toBe(6);
        expect(rowsOf(card(1, BARE))).toBe(5);
        expect(rowsOf(card(6, { title: " " }))).toBe(7);
        expect(rowsOf(card(6, { icon: "" }))).toBe(7);
    });

    it("decides whether the enlarged picture leaves room for the whole timeline", () => {
        expect(hasFullTimeline(card(6))).toBe(true);
        expect(hasFullTimeline(card(6, BARE))).toBe(true);
        expect(hasFullTimeline(card(4))).toBe(false);
        expect(hasFullTimeline(card(1, BARE))).toBe(false);
    });
});

describe("names", () => {
    const hass = cameraHass();
    const [north, south, surface] = ["image.a_north", "image.a_south", "image.a_surface"];

    it("tell a view from the others on the card", () => {
        expect(shortName(hass, north, [north, south, surface])).toBe("Northbound");
        expect(shortName(hass, north, [north, "image.b"])).toBe("Road 1 Example, Bridge");
        expect(shortName(hass, north, [north, south, "image.b"])).toBe("Road 1 Example, Bridge, Northbound");
        expect(shortName(hass, north, [north])).toBe("Road 1 Example, Bridge");
    });

    it("leave out what all the cameras' names start with, in whole parts", () => {
        const cameras: Record<string, string> = {
            "image.a_north": "Road 1 Example, Bridge",
            "image.a_south": "Road 1 Example, Bridge",
            "image.b": "Road 1 Example, Brook",
            "image.c": "Road 12 Example, Brook",
        };
        const states = { ...hass.states, "image.c": { ...hass.states["image.b"]!, entity_id: "image.c" } };
        const entities = { ...hass.entities, "image.c": { entity_id: "image.c", device_id: "c", platform: "digitraffic_live" } };
        const named = {
            ...hass,
            states,
            entities,
            formatEntityName: (state: HassEntity, [{ type }]: Array<{ type: string }>) =>
                type === "device" ? cameras[state.entity_id] : "View",
        } as HomeAssistant;
        expect(shortName(named, north, [north, "image.b"])).toBe("Bridge");
        expect(shortName(named, north, [north, south, "image.b"])).toBe("Bridge, View");
        expect(shortName(named, "image.b", [north, south, "image.b", "image.gone"])).toBe("Brook");
        expect(shortName(named, "image.b", [north, "image.b", "image.c"])).toBe("Road 1 Example, Brook");
    });

    it("leave out the view's when a camera's only view has none", () => {
        expect(nameOf(hass, "image.b", "entity")).toBe("");
        expect(shortName(hass, "image.b", ["image.b", north])).toBe("Road 2 Example, Hill");
    });

    it("come from the registry's names in a Home Assistant that doesn't put them together", () => {
        const old = { ...hass, formatEntityName: undefined };
        expect(nameOf(old, north, "device")).toBe("Road 1 Example, Bridge");
        expect(nameOf(old, north, "entity")).toBe("Northbound");
    });
});

describe("viewsBeside", () => {
    it("are the camera's own views, without other cameras' or other integrations' images", () => {
        expect(viewsBeside(cameraHass(), "image.a_south")).toEqual(["image.a_north", "image.a_south", "image.a_surface"]);
        expect(viewsBeside(cameraHass(), "image.gone")).toEqual(["image.gone"]);
    });
});

describe("pictureAt", () => {
    const pictures: Picture[] = [
        [1000, "a"],
        [1600, "b"],
        [2200, "c"],
    ];

    it("is the one taken nearest, before or after", () => {
        expect(pictureAt(pictures, 1200)?.[1]).toBe("a");
        expect(pictureAt(pictures, 1500)?.[1]).toBe("b");
        expect(pictureAt(pictures, 99)?.[1]).toBe("a");
    });

    it("is none when the camera took none around the time", () => {
        expect(pictureAt(pictures, 2200 + 1801)).toBeUndefined();
        expect(pictureAt([], 1000)).toBeUndefined();
    });
});

describe("stepAt", () => {
    const end = 1_800_000_000;

    it("goes in steps back from the end, no further than a day", () => {
        expect(stepAt(end - 1.4 * STEP, end)).toBe(end - STEP);
        expect(stepAt(end - 2 * DAY, end)).toBe(end - DAY);
    });

    it("is nothing at the end, where the newest pictures are", () => {
        expect(stepAt(end - 0.4 * STEP, end)).toBeNull();
        expect(stepAt(end + STEP, end)).toBeNull();
    });
});
