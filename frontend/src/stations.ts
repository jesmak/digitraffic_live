/** What the card reads from a road weather station: its sensors, found through the device, and what their values mean. */
import {
    FREEZING,
    GRIP_SCALE,
    HEAVY,
    HEAVY_TEXTS,
    GUST_MARGIN,
    PLATFORM,
    PRECIPITATION_ICONS,
    PRECIPITATION_TYPE_ICONS,
    SENSORS,
    WIND_UNITS,
} from "./const";
import type { SensorKey } from "./const";
import type { HassEntity, HomeAssistant } from "./hass";
import type { StationConfig } from "./types";

/** Stations written as plain device ids become objects, and empty ones are dropped. */
export function stationsOf(stations: Array<string | StationConfig> | undefined): StationConfig[] {
    // A single station written without the list around it is not a configuration the card can read.
    return (Array.isArray(stations) ? stations : [])
        .map((station) => (typeof station === "string" ? { device: station } : station))
        .filter((station) => !!station?.device);
}

/** The station's sensors by what they are. A sensor the station doesn't have is left out. */
export function stationSensors(hass: HomeAssistant, device: string): Partial<Record<SensorKey, string>> {
    const found: Partial<Record<SensorKey, string>> = {};
    for (const entry of Object.values(hass.entities ?? {})) {
        const key = entry?.translation_key as SensorKey | undefined;
        if (entry && entry.device_id === device && entry.platform === PLATFORM && key && SENSORS.includes(key)) {
            found[key] = entry.entity_id;
        }
    }
    return found;
}

/** The road weather stations there are, for the picker: devices with any of a station's sensors. */
export function stationDevices(hass: HomeAssistant): string[] {
    const devices = Object.values(hass.entities ?? {})
        .filter((entry) => entry?.platform === PLATFORM && SENSORS.includes(entry.translation_key as SensorKey) && entry.device_id)
        .map((entry) => entry?.device_id as string);
    return [...new Set(devices)];
}

export function stationName(hass: HomeAssistant, station: StationConfig): string {
    const device = hass.devices?.[station.device];
    return station.name || device?.name_by_user || device?.name || station.device;
}

/** Whether the station's device is in Home Assistant at all. */
export function stationExists(hass: HomeAssistant, station: StationConfig): boolean {
    return Boolean(hass.devices?.[station.device]);
}

/** The sensor's state, or nothing when the station doesn't measure it right now. */
export function reading(hass: HomeAssistant, entityId: string | undefined): HassEntity | undefined {
    const entity = entityId ? hass.states[entityId] : undefined;
    return entity && entity.state !== "unknown" && entity.state !== "unavailable" ? entity : undefined;
}

/**
 * The scale's parts. Those up to the station's condition are lit in that condition's colour, like a meter; the rest
 * stay faint in their own.
 */
export function scale(condition: string): Array<{ condition: string; lit: boolean }> {
    // From 0 for very slippery to 5 for good grip, -1 for a condition the scale doesn't know.
    const position = (GRIP_SCALE as readonly string[]).indexOf(condition);
    return GRIP_SCALE.map((part, index) => ({ condition: index <= position ? GRIP_SCALE[position] : part, lit: index <= position }));
}

/**
 * Gusts are worth showing only when they stand out from the mean wind. A user may have switched either sensor to
 * another unit, so both are compared in m/s; with a unit the card doesn't know, any gust above the mean is shown.
 */
export function showGusts(speed: HassEntity, gusts: HassEntity): boolean {
    const speedFactor = WIND_UNITS[String(speed.attributes.unit_of_measurement)];
    const gustsFactor = WIND_UNITS[String(gusts.attributes.unit_of_measurement)];
    if (speedFactor === undefined || gustsFactor === undefined) {
        return Number(gusts.state) > Number(speed.state);
    }
    return Number(gusts.state) * gustsFactor - Number(speed.state) * speedFactor >= GUST_MARGIN;
}

/**
 * How precipitation is shown: its icon, the key of its short text, and whether it is worth noting (freezing or heavy).
 * The type, when the station tells it, wins over the amount code; light rain is drawn as showers either way.
 */
export function precipitation(type: string | undefined, code: string | undefined): { icon: string; text?: string; notable: boolean } {
    const heavy = HEAVY.includes(code ?? "");
    if (type && PRECIPITATION_TYPE_ICONS[type]) {
        const icon = type === "rain" && code === "light" ? "wi:showers" : PRECIPITATION_TYPE_ICONS[type];
        const text = (heavy && HEAVY_TEXTS[type]) || type;
        return { icon, text, notable: FREEZING.includes(type) || (heavy && type !== "none") };
    }
    const [icon, text] = (code && PRECIPITATION_ICONS[code]) || ["wi:na", undefined];
    return { icon, text, notable: heavy };
}

/**
 * The wind with its gusts as one text, "3,1 (6,5) m/s", where both are shown in the same unit at the end of their
 * texts, and otherwise each with its own: "3,1 m/s (23,4 km/h)". `speed` and `gusts` are the formatted states.
 */
export function windText(speed: string, gusts: string | undefined, unit: string | undefined): string {
    if (!gusts) {
        return speed;
    }
    // Home Assistant puts a no-break space before the unit, which is kept.
    const ending = (text: string) => (unit && text.endsWith(unit) ? /\s$/u.exec(text.slice(0, -unit.length))?.[0] : undefined);
    const space = ending(speed);
    if (unit && space && ending(gusts)) {
        const number = (text: string) => text.slice(0, -unit.length - 1);
        return `${number(speed)} (${number(gusts)})${space}${unit}`;
    }
    return `${speed} (${gusts})`;
}

/** The index of the condition with the least grip, the first of equals, or -1 when none is on the scale. */
export function leastGrip(conditions: Array<string | undefined>): number {
    let least = -1;
    let rank: number = GRIP_SCALE.length;
    conditions.forEach((condition, index) => {
        const at = (GRIP_SCALE as readonly string[]).indexOf(condition ?? "");
        if (at !== -1 && at < rank) {
            rank = at;
            least = index;
        }
    });
    return least;
}
