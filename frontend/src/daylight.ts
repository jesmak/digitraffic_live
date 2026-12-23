/** When the sun is up, which the timeline marks. */

const RAD = Math.PI / 180;
/** The sun's altitude at sunrise and sunset: its upper edge on the horizon, as the air bends its light. */
const HORIZON = -0.833;
/** Closer together than any sunrise and sunset worth showing. */
const SAMPLE = 600;

/**
 * The sun's altitude in degrees, by the Astronomical Almanac's formula for the sun's place, good to a hundredth of a
 * degree. `time` is in seconds since the epoch.
 */
export function sunAltitude(time: number, latitude: number, longitude: number): number {
    const days = time / 86400 - 10957.5;
    const anomaly = (357.529 + 0.98560028 * days) * RAD;
    const sunLongitude = (280.459 + 0.98564736 * days + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RAD;
    const tilt = (23.439 - 0.00000036 * days) * RAD;
    const ascension = Math.atan2(Math.cos(tilt) * Math.sin(sunLongitude), Math.cos(sunLongitude));
    const declination = Math.asin(Math.sin(tilt) * Math.sin(sunLongitude));
    const hourAngle = (280.46061837 + 360.98564736629 * days + longitude) * RAD - ascension;
    const north = latitude * RAD;
    return Math.asin(Math.sin(north) * Math.sin(declination) + Math.cos(north) * Math.cos(declination) * Math.cos(hourAngle)) / RAD;
}

/** The stretches of daylight between two times. A stretch cut by either one starts or ends there. */
export function daylight(start: number, end: number, latitude: number, longitude: number): Array<[number, number]> {
    const up = (time: number) => sunAltitude(time, latitude, longitude) > HORIZON;
    const stretches: Array<[number, number]> = [];
    let since = up(start) ? start : undefined;
    for (let from = start; from < end; from += SAMPLE) {
        const to = Math.min(from + SAMPLE, end);
        if (up(to) === (since !== undefined)) {
            continue;
        }
        let [before, after] = [from, to];
        while (after - before > 1) {
            const middle = (before + after) / 2;
            if (up(middle) === up(from)) before = middle;
            else after = middle;
        }
        if (since === undefined) {
            since = after;
        } else {
            stretches.push([since, after]);
            since = undefined;
        }
    }
    if (since !== undefined) {
        stretches.push([since, end]);
    }
    return stretches;
}

/**
 * What the axis tells of the light: the day when it is whole on the timeline, and otherwise the night, which then is.
 * Nothing when neither is, as in the polar night.
 */
export function lightOf(
    stretches: Array<[number, number]>,
    start: number,
    end: number,
): { kind: "day" | "night"; from: number; to: number } | undefined {
    const day = stretches.find(([from, to]) => from > start && to < end);
    if (day) {
        return { kind: "day", from: day[0], to: day[1] };
    }
    return stretches.length === 2 ? { kind: "night", from: stretches[0][1], to: stretches[1][0] } : undefined;
}
