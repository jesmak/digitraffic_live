import type { Picture } from "../src/cameras";
import type { HassEntity, HomeAssistant } from "../src/hass";

/** The newest picture of every made-up camera. */
export const NEWEST = Date.parse("2026-12-23T12:00:00Z") / 1000;

const DEVICES: Record<string, string> = { a: "Road 1 Example, Bridge", b: "Road 2 Example, Hill" };
const VIEWS: Record<string, [device: string, name: string]> = {
    "image.a_north": ["a", "Northbound"],
    "image.a_south": ["a", "Southbound"],
    "image.a_surface": ["a", "Road surface"],
    "image.b": ["b", ""],
};

/** A day of a view's pictures, one every ten minutes. */
export function pictures(view: string): Picture[] {
    return Array.from({ length: 145 }, (_, index) => [NEWEST - (144 - index) * 600, `https://example.com/${view}.jpg?versionId=${index}`]);
}

/** Home Assistant with a camera of three views, one of a single nameless view, and an image of another integration. */
export function cameraHass(changes: Record<string, Partial<HassEntity>> = {}): HomeAssistant {
    const states: Record<string, HassEntity | undefined> = {};
    const entities: NonNullable<HomeAssistant["entities"]> = {};
    for (const [id, [device, name]] of Object.entries(VIEWS)) {
        entities[id] = { entity_id: id, device_id: device, platform: "digitraffic_live" };
        states[id] = {
            entity_id: id,
            state: new Date(NEWEST * 1000).toISOString(),
            last_changed: "2026-12-23",
            attributes: { entity_picture: `/api/image_proxy/${id}?token=1`, friendly_name: `${DEVICES[device]} ${name}`.trim() },
            ...changes[id],
        };
    }
    entities["image.other"] = { entity_id: "image.other", device_id: "a", platform: "template" };
    states["image.other"] = { ...states["image.b"]!, entity_id: "image.other" };
    return {
        states,
        entities,
        devices: Object.fromEntries(Object.entries(DEVICES).map(([id, name]) => [id, { id, name, name_by_user: null }])),
        language: "en",
        config: { latitude: 60.17, longitude: 24.94, time_zone: "UTC" },
        formatEntityState: (entity) => entity.state,
        formatEntityName: (entity, [{ type }]) => {
            const [device, name] = VIEWS[entity.entity_id] ?? ["", ""];
            return type === "device" ? (DEVICES[device] ?? "") : name;
        },
    };
}
