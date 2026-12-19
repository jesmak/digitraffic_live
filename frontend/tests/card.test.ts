import { afterEach, describe, expect, it, vi } from "vitest";

import "../src/road-conditions-card";
import type { RoadConditionsCard } from "../src/road-conditions-card";
import { compactStations, layoutFields } from "../src/editor";
import type { HomeAssistant } from "../src/hass";
import { browserLanguage, translate } from "../src/localize/localize";
import type { RoadConditionsCardConfig } from "../src/types";
import { DRY, SNOW, SPARSE, hass } from "./fixtures";

type Config = Partial<RoadConditionsCardConfig>;

function configOf(config: Config): RoadConditionsCardConfig {
    return { type: "custom:road-conditions-card", stations: ["station-a"], ...config } as RoadConditionsCardConfig;
}

async function card(state: HomeAssistant, config: Config, layout?: string): Promise<RoadConditionsCard> {
    const element = document.createElement("road-conditions-card");
    element.setConfig(configOf(config));
    element.hass = state;
    element.layout = layout;
    document.body.append(element);
    await element.updateComplete;
    return element;
}

function text(element: Element | null | undefined): string {
    return (element?.textContent ?? "").replace(/\s+/g, " ").trim();
}

function icons(root: ParentNode, selector: string): string[] {
    return [...root.querySelectorAll(`${selector} .icon`)].map((icon) => icon.getAttribute("data-icon") ?? "");
}

const THREE = { "station-a": DRY, "station-b": SPARSE, "station-c": SNOW };

describe("road-conditions-card", () => {
    afterEach(() => {
        document.body.innerHTML = "";
    });

    it("follows its size again after a move that also hands it a new hass", async () => {
        const observed: Element[] = [];
        vi.stubGlobal(
            "ResizeObserver",
            class {
                observe = (element: Element) => observed.push(element);
                unobserve = () => undefined;
                disconnect = () => observed.splice(0);
            },
        );
        const element = await card(hass(THREE), {});
        vi.unstubAllGlobals();
        const shown = element.shadowRoot!.querySelector("ha-card");
        expect(observed).toContain(shown);
        element.remove();
        expect(observed).toHaveLength(0);
        document.body.append(element);
        element.hass = { ...element.hass! };
        await element.updateComplete;
        expect(observed).toContain(shown);
    });

    describe("configuration", () => {
        it("refuses stations that aren't a list, and a station without its device", () => {
            const element = document.createElement("road-conditions-card");
            // One station written without the list is refused with the card's own message, not a TypeError.
            expect(() => element.setConfig(configOf({ stations: "station-a" as never }))).toThrow(
                translate(browserLanguage(), "common.invalid_configuration"),
            );
            // A station with a misspelt key is pointed out, not dropped while the others are shown.
            expect(() => element.setConfig(configOf({ stations: ["station-a", { devcie: "station-b" }] as never }))).toThrow(
                "Every station needs its device",
            );
        });

        it("names the options it no longer has", () => {
            const element = document.createElement("road-conditions-card");
            expect(() => element.setConfig(configOf({ height_mode: "fixed", row_step: "half" } as never))).toThrow(
                "These options are no longer in use, height_mode, row_step.",
            );
        });

        it.each<[string, Record<string, unknown>]>([
            ["an unknown layout", { layout: "grid" }],
            ["a title that isn't text", { title: 5 }],
            ["hide_scrollbar that isn't true or false", { hide_scrollbar: "yes" }],
            ["hide that isn't a list", { hide: "grip" }],
            ["hide with an unknown field", { hide: ["grip", "humidity"] }],
            ["an icon that isn't text", { icon: 5 }],
            ["icon_color that isn't true or false", { icon_color: "red" }],
        ])("refuses %s", (_name, extra) => {
            const element = document.createElement("road-conditions-card");
            expect(() => element.setConfig(configOf(extra))).toThrow(translate(browserLanguage(), "common.invalid_option"));
        });

        it("refuses the station layout with more than one station, and rows below the list's least", () => {
            const element = document.createElement("road-conditions-card");
            expect(() => element.setConfig(configOf({ layout: "station", stations: ["station-a", "station-b"] }))).toThrow(
                "The One station layout shows one station.",
            );
            expect(() => element.setConfig(configOf({ rows: 2 }))).toThrow("Invalid rows. It must be a whole number of at least 3.");
            expect(() => element.setConfig(configOf({ list_rows: 0 }))).toThrow("Invalid list_rows.");
            expect(() => element.setConfig(configOf({ height: 183 }))).toThrow(
                "Invalid height. It must be a number of pixels, at least 184.",
            );
            expect(() => element.setConfig(configOf({ layout: "line", hide: [], rows: null } as never))).not.toThrow();
        });
    });

    describe("size", () => {
        it.each<[string, Config, Record<string, unknown>]>([
            ["the list", {}, { columns: 12, min_columns: 9, max_columns: 12, min_rows: 3 }],
            ["the list held to rows", { rows: 6 }, { columns: 12, min_columns: 9, max_columns: 12, min_rows: 3, rows: 6 }],
            ["the line", { layout: "line" }, { columns: 12, min_columns: 6, max_columns: 12, rows: 1, min_rows: 1, max_rows: 1 }],
            ["one station", { layout: "station" }, { columns: 12, min_columns: 12, max_columns: 12, rows: 4, min_rows: 4, max_rows: 4 }],
        ])("gives the sections view the rows of %s", (_name, extra, options) => {
            const element = document.createElement("road-conditions-card");
            element.setConfig(configOf(extra));
            expect(element.getGridOptions()).toEqual(options);
        });

        // Three tiles to a line, and the grade with its scale a row of its own. Without it the tiles are smaller, so a row less.
        it.each<[string[], number]>([
            [[], 4],
            [["road_warning"], 4],
            [["air_temperature", "visibility"], 4],
            [["air_temperature", "visibility", "precipitation"], 3],
            [["air_temperature", "visibility", "precipitation", "road_surface", "wind", "road_temperature"], 2],
            [["grip"], 3],
            [["grip", "road_surface"], 3],
            [["grip", "air_temperature", "visibility", "precipitation"], 2],
            [["grip", "air_temperature", "visibility", "precipitation", "road_surface", "wind"], 2],
            [["grip", "air_temperature", "visibility", "precipitation", "road_surface", "wind", "road_temperature"], 2],
        ])("holds one station hiding %j to %i rows, in a masonry view too", async (hide, rows) => {
            const element = await card(hass({ "station-a": DRY }), { layout: "station", hide: hide as never });
            expect(element.getGridOptions()).toMatchObject({ rows, min_rows: rows, max_rows: rows });
            expect(element.shadowRoot!.querySelector("ha-card")!.getAttribute("style")).toBe(`height: ${rows * 64 - 8}px`);
            expect(element.getCardSize()).toBe(Math.ceil((rows * 64 - 8) / 50));
        });

        it("holds the list to its rows in a sections view, and to its list_rows following its content", async () => {
            const held = await card(hass(THREE), { stations: Object.keys(THREE), grid_options: { rows: 5 } }, "grid");
            expect(held.shadowRoot!.querySelector("ha-card")!.getAttribute("style")).toBe("height: 100%; --road-row: 76px");
            const follows = await card(hass(THREE), { stations: Object.keys(THREE), list_rows: 4 });
            expect(follows.shadowRoot!.querySelector("ha-card")!.getAttribute("style")).toBe("--road-list: 256px; --road-row: 76px");
        });
    });

    describe("list", () => {
        it("has a title and a road by default, and no header for a space and an empty icon", async () => {
            const titled = (await card(hass(THREE), { stations: Object.keys(THREE) })).shadowRoot!;
            expect(text(titled.querySelector(".look-title"))).toBe("Ajokeli");
            expect(titled.querySelector(".look-disc ha-icon")?.getAttribute("icon")).toBe("mdi:road-variant");
            const iconless = (await card(hass(THREE), { icon: "" })).shadowRoot!;
            expect(text(iconless.querySelector(".look-title"))).toBe("Ajokeli");
            expect(iconless.querySelector(".look-disc")).toBeNull();
            const untitled = (await card(hass(THREE), { title: " ", icon: "mdi:car" })).shadowRoot!;
            expect(untitled.querySelector(".look-disc ha-icon")?.getAttribute("icon")).toBe("mdi:car");
            const bare = (await card(hass(THREE), { title: " ", icon: "", stations: Object.keys(THREE) })).shadowRoot!;
            expect(bare.querySelector(".look-header")).toBeNull();
            expect(bare.querySelector(".list.headless")).not.toBeNull();
        });

        it("lists the stations as rows of three lines under the title", async () => {
            const root = (
                await card(hass(THREE), { title: "Kelit", stations: [{ device: "station-a", name: "VT1" }, "station-b", "station-c"] })
            ).shadowRoot!;
            expect(text(root.querySelector(".look-title"))).toBe("Kelit");
            const rows = [...root.querySelectorAll(".row")];
            expect(rows.map((row) => text(row.querySelector(".row-name")))).toEqual([
                "VT1",
                "Road 1 Example, station-b",
                "Road 1 Example, station-c",
            ]);
            expect(rows.map((row) => row.querySelectorAll(".ln").length)).toEqual([3, 3, 3]);
            expect(text(rows[0].querySelector(".row-grade"))).toBe("good0,82 µ");
            expect(icons(rows[0], ".vals")).toEqual(["mdi:road-variant", "mdi:layers-outline", "wi:strong-wind"]);
            expect(rows[0].querySelectorAll(".scale.small .part.lit")).toHaveLength(6);
            // A winter road has its warning first, three parts of its scale lit.
            expect(text(rows[2].querySelector(".val.notable"))).toBe("beware");
            expect(rows[2].querySelectorAll(".scale.small .part.lit")).toHaveLength(3);
        });

        it("hides the scrollbar only when told to", async () => {
            for (const hide of [true, false]) {
                const list = (await card(hass(THREE), { hide_scrollbar: hide })).shadowRoot!.querySelector(".list")!;
                expect(list.classList.contains("scroll-hidden")).toBe(hide);
            }
        });

        it("shows neither grade nor scale for a station without a grip reading", async () => {
            const row = (await card(hass(THREE), { stations: ["station-b"] })).shadowRoot!.querySelector(".row")!;
            expect(row.querySelector(".row-grade")).toBeNull();
            expect(row.querySelector(".scale")).toBeNull();
            expect(text(row.querySelector(".ln:nth-child(2)"))).toBe("4,6 °C");
        });

        it("shows freezing or heavy precipitation in the warning colour, and other precipitation not at all", async () => {
            const state = hass({ "station-a": { ...DRY, precipitation_type: ["freezing_rain"] }, "station-c": SNOW });
            const root = (await card(state, { stations: ["station-a", "station-c"] })).shadowRoot!;
            expect([...root.querySelectorAll(".ln:nth-child(3) .val")].map(text)).toEqual(["3,1 (7,3) m/s", "Jäätävä sade", "5,2 m/s"]);
            expect(root.querySelector(".ln:nth-child(3) .val.notable")).not.toBeNull();
        });

        it("leaves out the lines that hide leaves empty, each row 22 px lower for each", async () => {
            const element = await card(hass(THREE), { stations: Object.keys(THREE), hide: ["wind", "precipitation", "grip"] });
            const root = element.shadowRoot!;
            expect([...root.querySelectorAll(".row")].map((row) => row.querySelectorAll(".ln").length)).toEqual([2, 2, 2]);
            expect(root.querySelector(".row-grade, .scale")).toBeNull();
            expect(root.querySelector("ha-card")!.getAttribute("style")).toContain("--road-row: 54px");
            // Hiding only some of a line's values keeps the line.
            element.setConfig(configOf({ stations: Object.keys(THREE), hide: ["road_warning", "road_surface"] }));
            await element.updateComplete;
            expect([...root.querySelectorAll(".row")].map((row) => text(row.querySelector(".ln:nth-child(2)")))).toEqual([
                "5,3 °C",
                "4,6 °C",
                "-4,2 °C",
            ]);
        });

        it("says so when a station has no readings or no sensors, and taps only a station with sensors", async () => {
            const state = hass({ ...THREE, "station-bare": {} });
            for (const [id, entity] of Object.entries(state.states)) {
                if (entity && id.includes("station_a")) {
                    state.states[id] = { ...entity, state: "unavailable" };
                }
            }
            const rows = [
                ...(await card(state, { stations: ["station-a", "station-gone", "station-bare"] })).shadowRoot!.querySelectorAll(".row"),
            ];
            expect(rows.map((row) => row.tagName)).toEqual(["BUTTON", "DIV", "DIV"]);
            expect(rows.map((row) => text(row.querySelector(".row-message")))).toEqual([
                "Lukemat eivät ole juuri nyt saatavilla",
                "Asemaa ei löydy",
                "Antureita ei löydy",
            ]);
            // The missing one has a name of its own rather than its id, which is behind the button.
            expect(rows.map((row) => text(row.querySelector(".row-name")))).toEqual([
                "Road 1 Example, station-a",
                "Tiesääasema",
                "Road 1 Example, station-bare",
            ]);
            expect(rows[1].querySelector(".look-ids-button")?.getAttribute("aria-label")).toBe("station-gone");
        });

        it("opens a row's grip, or its road temperature without one", async () => {
            const element = await card(hass(THREE), { stations: ["station-a", "station-b"] });
            const opened: unknown[] = [];
            element.addEventListener("hass-more-info", (event) => opened.push((event as CustomEvent).detail.entityId));
            element.shadowRoot!.querySelectorAll<HTMLElement>(".row").forEach((row) => row.click());
            expect(opened).toEqual(["sensor.tie_station_a_grip_condition_fi", "sensor.tie_station_b_road_temperature_fi"]);
        });
    });

    it.each(["list", "line"] as const)("colours the icon of the %s by the least grip, unless told not to", async (layout) => {
        const tone = async (config: Config) =>
            (await card(hass(THREE), { layout, stations: Object.keys(THREE), ...config }))
                .shadowRoot!.querySelector(".look-disc")!
                .getAttribute("style");
        expect(await tone({})).toBe("--look-state: var(--road-fair-winter)");
        expect(await tone({ stations: ["station-a", "station-b"] })).toBe("--look-state: var(--road-good)");
        expect(await tone({ icon_color: false })).toBe("");
        expect(await tone({ hide: ["grip"] })).toBe("");
    });

    it("colours one station's icon by its grip, unless told not to", async () => {
        const tone = async (config: Config) =>
            (await card(hass(THREE), { layout: "station", stations: ["station-c"], ...config }))
                .shadowRoot!.querySelector(".look-disc")!
                .getAttribute("style");
        expect(await tone({})).toBe("--look-state: var(--road-fair-winter)");
        expect(await tone({ stations: ["station-b"] })).toBe("");
        expect(await tone({ icon_color: false })).toBe("");
    });

    describe("nothing to show", () => {
        const unavailable = () => {
            const state = hass(THREE);
            for (const [id, entity] of Object.entries(state.states)) {
                state.states[id] = { ...entity!, state: "unavailable" };
            }
            return state;
        };

        it.each<[string, Config, HomeAssistant, string]>([
            ["nothing chosen", { stations: undefined }, hass(THREE), "Lisää tiesääasemat kortin asetuksista"],
            ["an empty list", { stations: [] }, hass(THREE), "Lisää tiesääasemat kortin asetuksista"],
            ["a station that isn't there", { stations: ["station-gone"] }, hass(THREE), "Asemaa ei löydy station-gone"],
        ])("says so with %s, with only the configuration's own icon and title over it", async (_name, extra, state, message) => {
            for (const layout of ["list", "station", "line"] as const) {
                const root = (await card(state, { layout, ...extra })).shadowRoot!;
                expect(text(root.querySelector(".look-message"))).toBe(message);
                expect(root.querySelector(".look-title, .look-disc, .list, .tiles")).toBeNull();
            }
            const own = (await card(state, { title: "Tiet", icon: "mdi:car", ...extra })).shadowRoot!;
            expect(text(own.querySelector(".look-title"))).toBe("Tiet");
            expect(own.querySelector(".look-disc ha-icon")?.getAttribute("icon")).toBe("mdi:car");
        });

        it("counts the stations when none of several is there, in the list and on the line", async () => {
            for (const layout of ["list", "line"] as const) {
                const root = (await card(hass({}), { layout, stations: ["station-x", "station-y"] })).shadowRoot!;
                expect(text(root.querySelector(".look-message-words"))).toBe("2 asemaa ei löydy");
            }
        });

        it("names the station without readings, and on the line only says so", async () => {
            const one = (await card(unavailable(), { layout: "station" })).shadowRoot!;
            expect(text(one.querySelector(".look-title"))).toBe("Road 1 Example, station-a");
            expect(text(one.querySelector(".look-message"))).toBe("Lukemat eivät ole juuri nyt saatavilla");
            expect(one.querySelector(".tiles")).toBeNull();
            const line = (await card(unavailable(), { layout: "line", stations: Object.keys(THREE) })).shadowRoot!;
            expect(text(line.querySelector(".look-message"))).toBe("Lukemat eivät ole juuri nyt saatavilla");
            const bare = (await card(hass({ "station-bare": {} }), { layout: "line", stations: ["station-bare"] })).shadowRoot!;
            expect(text(bare.querySelector(".look-message"))).toBe("Antureita ei löydy");
        });

        it("names one station without sensors", async () => {
            const root = (await card(hass({ "station-bare": {} }), { layout: "station", stations: ["station-bare"] })).shadowRoot!;
            expect(text(root.querySelector(".look-title"))).toBe("Road 1 Example, station-bare");
            expect(text(root.querySelector(".look-message"))).toBe("Antureita ei löydy");
            expect(root.querySelector(".tiles")).toBeNull();
        });

        it("gives a problem in the list's place the card's least height", async () => {
            const element = await card(hass(THREE), { stations: [] }, "grid");
            const box = element.shadowRoot!.querySelector<HTMLElement>("ha-card")!;
            (element as unknown as { fillRows(card: HTMLElement): void }).fillRows(box);
            expect(box.style.minHeight).toBe("184px");
        });
    });

    describe("one station", () => {
        it("shows the grade on the scale and six tiles, a dash in one without a reading", async () => {
            const root = (
                await card(hass({ "station-c": { ...SNOW, visibility: ["unavailable"] } }), { layout: "station", stations: ["station-c"] })
            ).shadowRoot!;
            expect(text(root.querySelector(".look-title"))).toBe("Road 1 Example, station-c");
            expect(text(root.querySelector(".grade"))).toBe("fair_winter 0,22 µ");
            expect(root.querySelectorAll(".scale.large .part.lit")).toHaveLength(3);
            expect(text(root.querySelector(".pill.warn"))).toBe("beware");
            expect([...root.querySelectorAll(".tile .tile-name")].map(text)).toEqual([
                "Tie",
                "Ilma",
                "Tienpinta",
                "Tuuli",
                "Sade",
                "Näkyvyys",
            ]);
            // The text, and its copy unseen for fit to count its lines.
            expect(text(root.querySelector(".tile.precipitation .tile-value"))).toBe("LumiLumi");
            expect(text(root.querySelector(".tile.precipitation .measure"))).toBe("Lumi");
            expect(root.querySelector(".tiles")!.className).toBe("tiles count-6");
            expect(root.querySelector(".tile.none")?.tagName).toBe("DIV");
            expect(text(root.querySelector(".tile.none .tile-value"))).toBe("–");
            expect(root.querySelector("ha-card.compact")).toBeNull();
        });

        it("draws the wind with its gusts both on one line and on two, for fit to choose", async () => {
            const tile = (await card(hass({ "station-a": DRY }), { layout: "station" })).shadowRoot!.querySelector(".tile.wind")!;
            expect(text(tile.querySelector(".one"))).toBe("3,1 (7,3) m/s");
            expect([...tile.querySelectorAll(".two > span")].map(text)).toEqual(["3,1 m/s", "7,3 m/s"]);
            expect(icons(tile, ".gusts")).toEqual(["mdi:windsock"]);
        });

        it("leaves out the gauge without a grip reading, and the tiles hide leaves out", async () => {
            const sparse = (await card(hass({ "station-b": SPARSE }), { layout: "station", stations: ["station-b"] })).shadowRoot!;
            expect(sparse.querySelector(".gauge")).toBeNull();
            expect(sparse.querySelectorAll(".tile")).toHaveLength(6);
            const hidden = (
                await card(hass({ "station-b": SPARSE }), { layout: "station", stations: ["station-b"], hide: ["grip", "road_surface"] })
            ).shadowRoot!;
            expect(hidden.querySelector("ha-card.compact")).not.toBeNull();
            expect(hidden.querySelector(".tiles")!.className).toBe("tiles count-5");
            expect([...hidden.querySelectorAll(".tile .tile-name")].map(text)).toEqual(["Tie", "Ilma", "Tuuli", "Sade", "Näkyvyys"]);
        });

        it("opens a tile's sensor, the grade's and the warning's", async () => {
            const element = await card(hass({ "station-c": SNOW }), { layout: "station", stations: ["station-c"] });
            const opened: string[] = [];
            element.addEventListener("hass-more-info", (event) => opened.push((event as CustomEvent).detail.entityId));
            for (const selector of [".tile.visibility", ".grade", ".pill.warn"]) {
                element.shadowRoot!.querySelector<HTMLElement>(selector)!.click();
            }
            expect(opened).toEqual([
                "sensor.tie_station_c_visibility_fi",
                "sensor.tie_station_c_grip_condition_fi",
                "sensor.tie_station_c_road_warning_fi",
            ]);
        });

        it("says so in place of the tiles when the station isn't there, under the name it was given", async () => {
            const root = (await card(hass({}), { layout: "station", stations: [{ device: "station-gone", name: "VT1" }] })).shadowRoot!;
            expect(text(root.querySelector(".look-title"))).toBe("VT1");
            expect(text(root.querySelector(".look-message-words"))).toBe("Asemaa ei löydy");
            expect(root.querySelector(".tiles")).toBeNull();
        });
    });

    describe("line", () => {
        it("names the station with the least grip, the stations warned and a block for each in its popup", async () => {
            const root = (await card(hass(THREE), { layout: "line", stations: Object.keys(THREE) })).shadowRoot!;
            expect(text(root.querySelector(".look-line-main"))).toBe("Road 1 Example, station-c");
            expect([...root.querySelectorAll(".line-rest > :not(.sep)")].map(text)).toEqual(["fair_winter", "-4,2 °C", "1"]);
            expect(icons(root, ".line-rest .notable")).toEqual(["mdi:alert-outline"]);
            expect(root.querySelector(".line-tip-target")!.getAttribute("aria-label")).toBe(
                "Road 1 Example, station-c, fair_winter 0,22\u00a0µ, Tien lämpötila -4,2\u00a0°C, Tiesäävaroitus 1 asemalla",
            );
            expect([...root.querySelectorAll(".tip-block .tip-text")].map(text)).toEqual([
                "good 0,82 µ · Tien lämpötila 5,3 °C · Tuuli 3,1 (7,3) m/s",
                "Tien lämpötila 4,6 °C · Tuuli 1,8 m/s",
                "fair_winter 0,22 µ · Tien lämpötila -4,2 °C · Tuuli 5,2 m/s",
            ]);
            expect(root.querySelectorAll(".tip-panel")).toHaveLength(1);
        });

        it("names the first station with readings when none has grip, or grip is hidden", async () => {
            const root = (await card(hass(THREE), { layout: "line", stations: Object.keys(THREE), hide: ["grip", "road_warning"] }))
                .shadowRoot!;
            expect(text(root.querySelector(".look-line-main"))).toBe("Road 1 Example, station-a");
            expect(text(root.querySelector(".line-rest"))).toBe("5,3 °C");
            const gone = (await card(hass(THREE), { layout: "line", stations: ["station-gone", "station-b"] })).shadowRoot!;
            expect(text(gone.querySelector(".look-line-main"))).toBe("Road 1 Example, station-b");
        });
    });

    it("redraws only when one of its stations' sensors changes, or the language or registry does", async () => {
        const state = hass({ "station-a": DRY, "station-b": SPARSE });
        const element = await card(state, { layout: "station" });
        let renders = 0;
        const original = element["render"].bind(element);
        element["render"] = () => {
            renders += 1;
            return original();
        };
        element.hass = {
            ...state,
            states: {
                ...state.states,
                "sensor.elsewhere": { entity_id: "sensor.elsewhere", state: "1", last_changed: "", attributes: {} },
            },
        };
        await element.updateComplete;
        expect(renders).toBe(0);
        const id = "sensor.tie_station_a_grip_fi";
        element.hass = {
            ...state,
            states: { ...state.states, [id]: { ...(state.states[id] as NonNullable<(typeof state.states)[string]>), state: "0.4" } },
        };
        await element.updateComplete;
        expect(renders).toBe(1);
        element.hass = { ...element.hass, locale: { language: "en" } };
        await element.updateComplete;
        expect(renders).toBe(2);
        // A sensor removed from the registry is gone from the card, though its sensors were looked up before.
        const entities = { ...element.hass.entities };
        delete entities["sensor.tie_station_a_visibility_fi"];
        element.hass = { ...element.hass, entities };
        await element.updateComplete;
        expect(renders).toBe(3);
        expect(element.shadowRoot!.querySelector(".tile.visibility")).toBeNull();
        // So is a device's new name, and a device that is gone.
        element.hass = { ...element.hass, devices: {} };
        await element.updateComplete;
        expect(renders).toBe(4);
        expect(text(element.shadowRoot!.querySelector(".look-message-words"))).toBe("Station not found");
    });
});

describe("editor", () => {
    afterEach(() => {
        document.body.innerHTML = "";
    });

    it("writes a station without a name as its device id", () => {
        expect(compactStations([{ device: "station-a" }, { device: "station-b", name: "VT1" }, { device: "" }])).toEqual([
            "station-a",
            { device: "station-b", name: "VT1" },
        ]);
    });

    it("offers what each layout shows", () => {
        expect(layoutFields(configOf({ layout: "line" }))).toEqual(["grip", "road_warning", "road_temperature", "wind"]);
        expect(layoutFields(configOf({}))).not.toContain("visibility");
    });

    type Form = HTMLElement & { data: Record<string, unknown>; schema: Array<{ name: string }> };

    async function editor(config: Config): Promise<{ forms: Form[]; saved: unknown[] }> {
        const element = document.createElement("road-conditions-card-editor");
        element.hass = { states: {}, entities: {}, devices: {}, locale: { language: "en" } } as unknown as HomeAssistant;
        element.setConfig(configOf(config));
        document.body.append(element);
        await element.updateComplete;
        const saved: unknown[] = [];
        element.addEventListener("config-changed", (event) => saved.push((event as CustomEvent<{ config: unknown }>).detail.config));
        return { forms: [...element.shadowRoot!.querySelectorAll<Form>("ha-form")], saved };
    }

    it("puts the header with the stations and what is shown after the stations' help, the shown fields ticked but the hidden", async () => {
        const { forms, saved } = await editor({ title: "Tiet", hide: ["wind"] });
        expect(forms[0].schema.map((entry) => entry.name)).toEqual(["layout", "title", "icon", "icon_color", "stations"]);
        expect(forms[1].schema.map((entry) => entry.name)).toEqual(["shown", "list_rows"]);
        expect(forms[1].data.shown).toEqual(["grip", "road_warning", "road_temperature", "road_surface", "precipitation"]);
        forms[1].dispatchEvent(
            new CustomEvent("value-changed", {
                detail: { value: { ...forms[1].data, shown: [...(forms[1].data.shown as string[]), "wind"] } },
            }),
        );
        forms[1].dispatchEvent(new CustomEvent("value-changed", { detail: { value: { ...forms[1].data, shown: ["grip"] } } }));
        expect(saved).toEqual([
            { type: "custom:road-conditions-card", stations: ["station-a"], title: "Tiet" },
            {
                type: "custom:road-conditions-card",
                stations: ["station-a"],
                title: "Tiet",
                hide: ["road_warning", "road_temperature", "road_surface", "wind", "precipitation"],
            },
        ]);
    });

    it("offers one station no title", async () => {
        const { forms } = await editor({ layout: "station" });
        expect(forms[0].schema.map((entry) => entry.name)).toEqual(["layout", "icon", "icon_color", "stations"]);
        expect(forms[1].schema.map((entry) => entry.name)).toEqual(["shown"]);
    });

    it("offers the icon's colour only with an icon and the grip to colour it by", async () => {
        const offered = async (config: Config) => (await editor(config)).forms[0].schema.some((entry) => entry.name === "icon_color");
        expect(await offered({})).toBe(true);
        expect(await offered({ icon: "" })).toBe(false);
        expect(await offered({ hide: ["grip"] })).toBe(false);
    });

    it("saves a cleared icon as none, leaves the defaults out, and names the title an empty field brings back", async () => {
        const { forms, saved } = await editor({});
        expect(forms[0].data).toMatchObject({ icon: "mdi:road-variant", icon_color: true });
        const save = (value: object) =>
            forms[0].dispatchEvent(new CustomEvent("value-changed", { detail: { value: { ...forms[0].data, ...value } } }));
        save({ icon: undefined });
        save({ title: "" });
        save({ icon_color: false });
        expect(saved).toEqual([
            { type: "custom:road-conditions-card", stations: ["station-a"], icon: "" },
            { type: "custom:road-conditions-card", stations: ["station-a"] },
            { type: "custom:road-conditions-card", stations: ["station-a"], icon_color: false },
        ]);
        const { computeHelper } = forms[0] as unknown as { computeHelper(entry: { name: string }): string };
        expect(computeHelper({ name: "title" })).toContain("the title shown is Road conditions.");
    });
});
