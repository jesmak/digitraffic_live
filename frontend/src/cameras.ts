/** The road cameras card's settings and size, and finding its cameras' views, their names and their pictures. */
import { PLATFORM } from "./const";
import type { HomeAssistant, LovelaceCardConfig } from "./hass";

/** One view of a road camera: its image entity, and the name the card gives it. */
export interface ViewConfig {
    entity: string;
    name?: string;
}

export interface RoadCamerasCardConfig extends LovelaceCardConfig {
    /** Image entities of digitraffic_live: an entity id, or one with its name. */
    entities: Array<string | ViewConfig>;
    /** Left out, the card's own title. Only spaces is none. */
    title?: string;
    /** Left out, a camera. An empty one is none. */
    icon?: string;
}

/** When a picture was taken, in seconds, and its address. */
export type Picture = [time: number, url: string];

export const CAMERAS_ICON = "mdi:cctv";

/** Digitraffic keeps a day of pictures, one every ten minutes. */
export const DAY = 24 * 3600;
export const STEP = 600;

/** How far from the time looked at a picture may have been taken. Past that the camera has none from that time. */
const GAP = 30 * 60;

/** The least height of a picture in the grid, and of one with the whole width to itself. */
const LEAST_PICTURE = 96;
const LEAST_WIDE_PICTURE = 150;
const GRID_GAP = 8;
const HEADER = 40;
/** The card's padding and border, and the one-line timeline. */
const AROUND = 70;
/** The room the enlarged picture needs before the timeline gets the lines of its own. */
const FULL_TIMELINE_FROM = 366;

/** The views as objects, without empty ones and ones given twice. */
export function viewsOf(entities: RoadCamerasCardConfig["entities"] | undefined): ViewConfig[] {
    const views = (Array.isArray(entities) ? entities : [])
        .map((view) => (typeof view === "string" ? { entity: view } : view))
        .filter((view) => !!view?.entity);
    return views.filter((view, index) => views.findIndex((other) => other.entity === view.entity) === index);
}

export function iconOf({ icon }: Pick<RoadCamerasCardConfig, "icon">): string {
    return (icon ?? CAMERAS_ICON).trim();
}

function headerHeight(config: RoadCamerasCardConfig): number {
    return (config.title ?? "title").trim() || iconOf(config) ? HEADER : 0;
}

/** The card's height in rows of a sections view, from the number of views. A picture enlarged needs six, or five without the header. */
export function rowsOf(config: RoadCamerasCardConfig): number {
    const count = viewsOf(config.entities).length;
    const lines = count === 2 ? 2 : Math.ceil(count / 2);
    const pictures = lines * ((count === 2 ? LEAST_WIDE_PICTURE : LEAST_PICTURE) + GRID_GAP) - GRID_GAP;
    const header = headerHeight(config);
    return Math.max(header ? 6 : 5, Math.ceil((AROUND + header + pictures + 8) / 64));
}

export function heightOf(config: RoadCamerasCardConfig): number {
    return rowsOf(config) * 64 - 8;
}

/** Whether an enlarged picture leaves the timeline room for its own lines, with the time in words and an axis. */
export function hasFullTimeline(config: RoadCamerasCardConfig): boolean {
    return heightOf(config) - headerHeight(config) >= FULL_TIMELINE_FROM;
}

/** Every view of every road camera there is, which the registry knows even while they have no picture. */
export function cameraViews(hass: HomeAssistant): string[] {
    return Object.values(hass.entities ?? {})
        .filter((entry) => entry?.platform === PLATFORM && entry.entity_id.startsWith("image."))
        .map((entry) => entry!.entity_id);
}

export function cameraOf(hass: HomeAssistant, entity: string): string | undefined {
    return hass.entities?.[entity]?.device_id ?? undefined;
}

/** All views of the camera that the view belongs to, itself included. */
export function viewsBeside(hass: HomeAssistant, entity: string): string[] {
    const camera = cameraOf(hass, entity);
    return camera ? cameraViews(hass).filter((view) => cameraOf(hass, view) === camera) : [entity];
}

/** The name of a camera, or of one of its views, such as "Imatralle". A camera's only view may have no name. */
export function nameOf(hass: HomeAssistant, entity: string, part: "device" | "entity"): string {
    const state = hass.states[entity];
    if (state && hass.formatEntityName) {
        return hass.formatEntityName(state, [{ type: part }]) ?? "";
    }
    const device = hass.devices?.[cameraOf(hass, entity) ?? ""];
    const camera = device?.name_by_user || device?.name || "";
    if (part === "device") {
        return camera;
    }
    const whole = String(state?.attributes.friendly_name ?? "");
    return whole.startsWith(camera) ? whole.slice(camera.length).trim() : whole;
}

/** The name of the camera and its view. */
export function wholeName(hass: HomeAssistant, entity: string): string {
    return [nameOf(hass, entity, "device"), nameOf(hass, entity, "entity")].filter(Boolean).join(", ");
}

/**
 * The name of a view the configuration gives none: what tells it from the others on the card, as both names seldom fit.
 * The view's own when they are all of one camera, and the camera's when it has no other view there. Of the camera's name,
 * the parts that all of the cameras' names start with are left out, such as the road and the town.
 */
export function shortName(hass: HomeAssistant, entity: string, shown: string[]): string {
    const camera = cameraOf(hass, entity);
    const others = shown.filter((other) => other !== entity);
    const beside = others.filter((other) => cameraOf(hass, other) === camera).length;
    const view = nameOf(hass, entity, "entity");
    if (beside && beside === others.length) {
        return view || wholeName(hass, entity);
    }
    const parts = nameOf(hass, entity, "device").split(", ");
    const names = others.map((other) => nameOf(hass, other, "device")).filter((name) => name && name !== parts.join(", "));
    let same = 0;
    while (names.length && same < parts.length - 1 && names.every((name) => name.split(", ")[same] === parts[same])) {
        same++;
    }
    return [...parts.slice(same), beside ? view : ""].filter(Boolean).join(", ") || view;
}

/** When the view's newest picture was taken, in seconds, which is its entity's state, or nothing without a new one. */
export function newestTime(hass: HomeAssistant, entity: string): number | undefined {
    const time = Date.parse(hass.states[entity]?.state ?? "");
    return Number.isNaN(time) ? undefined : Math.floor(time / 1000);
}

/** The picture taken nearest to the time, or none when the camera took none around it. */
export function pictureAt(pictures: Picture[], time: number): Picture | undefined {
    let best: Picture | undefined;
    for (const picture of pictures) {
        if (Math.abs(picture[0] - time) <= Math.abs((best?.[0] ?? Infinity) - time)) {
            best = picture;
        }
    }
    return best && Math.abs(best[0] - time) <= GAP ? best : undefined;
}

/** A time on the timeline, in steps back from its end, or nothing at the end itself, where the newest pictures are. */
export function stepAt(time: number, end: number): number | null {
    const steps = Math.min(DAY / STEP, Math.round((end - time) / STEP));
    return steps <= 0 ? null : end - steps * STEP;
}
