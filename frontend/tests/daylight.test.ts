import { describe, expect, it } from "vitest";

import { daylight, lightOf } from "../src/daylight";

const at = (text: string) => Date.parse(text) / 1000;
const HELSINKI = [60.17, 24.94] as const;
const OULU = [65.01, 25.47] as const;
const UTSJOKI = [69.91, 27.03] as const;

/** Sunrises and sunsets by Python's astral library, which Home Assistant uses. */
describe("daylight", () => {
    it.each([
        ["Helsinki at midwinter", HELSINKI, "2026-12-23T00:00:00Z", "2026-12-23T07:25:17Z", "2026-12-23T13:13:17Z"],
        ["Helsinki in October", HELSINKI, "2026-10-01T00:00:00Z", "2026-10-01T04:25:53Z", "2026-10-01T15:52:42Z"],
        ["Oulu at midwinter", OULU, "2026-12-23T00:00:00Z", "2026-12-23T08:30:44Z", "2026-12-23T12:03:35Z"],
        ["Oulu at midsummer", OULU, "2026-06-21T22:00:00Z", "2026-06-21T23:20:20Z", "2026-06-22T21:19:41Z"],
        ["Utsjoki in March", UTSJOKI, "2026-03-20T00:00:00Z", "2026-03-20T04:12:03Z", "2026-03-20T16:28:44Z"],
    ])("is from sunrise to sunset in %s", (_place, [latitude, longitude], start, sunrise, sunset) => {
        const stretches = daylight(at(start), at(start) + 86400, latitude, longitude);
        expect(stretches).toHaveLength(1);
        expect(Math.abs(stretches[0][0] - at(sunrise))).toBeLessThan(120);
        expect(Math.abs(stretches[0][1] - at(sunset))).toBeLessThan(120);
    });

    it("is cut by the ends of the time asked about", () => {
        const [start, end] = [at("2026-12-22T10:00:00Z"), at("2026-12-23T10:00:00Z")];
        const stretches = daylight(start, end, ...HELSINKI);
        expect(stretches).toHaveLength(2);
        expect(stretches[0][0]).toBe(start);
        expect(stretches[1][1]).toBe(end);
    });

    it("is nothing in the polar night and everything under the midnight sun", () => {
        expect(daylight(at("2026-12-23T00:00:00Z"), at("2026-12-24T00:00:00Z"), ...UTSJOKI)).toEqual([]);
        const [start, end] = [at("2026-06-21T00:00:00Z"), at("2026-06-22T00:00:00Z")];
        expect(daylight(start, end, ...UTSJOKI)).toEqual([[start, end]]);
    });
});

describe("lightOf", () => {
    it("tells the day when it is whole, and otherwise the night between two parts of a day", () => {
        expect(lightOf([[20, 40]], 0, 100)).toEqual({ kind: "day", from: 20, to: 40 });
        expect(
            lightOf(
                [
                    [0, 30],
                    [70, 100],
                ],
                0,
                100,
            ),
        ).toEqual({ kind: "night", from: 30, to: 70 });
    });

    it("tells nothing when neither is whole", () => {
        expect(lightOf([], 0, 100)).toBeUndefined();
        expect(lightOf([[0, 100]], 0, 100)).toBeUndefined();
        expect(lightOf([[0, 10]], 0, 100)).toBeUndefined();
    });
});
