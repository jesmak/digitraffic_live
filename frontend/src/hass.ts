/** The little of Home Assistant a card needs, so the unmaintained custom-card-helpers isn't a dependency. */

export interface HassEntity {
    entity_id: string;
    state: string;
    last_changed: string;
    attributes: Record<string, unknown>;
}

/** An entity's registry entry as the frontend has it: enough to find a device's sensors by what they are. */
interface EntityRegistryEntry {
    entity_id: string;
    device_id?: string | null;
    platform?: string;
    translation_key?: string | null;
}

interface DeviceRegistryEntry {
    id: string;
    name?: string | null;
    name_by_user?: string | null;
}

/** One part of an entity's name, as `formatEntityName` puts them together. */
interface NamePart {
    type: "entity" | "device";
}

export interface HomeAssistant {
    states: Record<string, HassEntity | undefined>;
    entities?: Record<string, EntityRegistryEntry | undefined>;
    devices?: Record<string, DeviceRegistryEntry | undefined>;
    language?: string;
    /** `time_zone` is the user's choice between the browser's zone and the server's, `time_format` their clock's. */
    locale?: { language?: string; time_zone?: "local" | "server"; time_format?: "language" | "system" | "12" | "24" };
    config?: { time_zone?: string; latitude?: number; longitude?: number };
    callWS?<T>(message: Record<string, unknown>): Promise<T>;
    /** The address of a path on the server, which isn't the page's own when the dashboard is cast. */
    hassUrl?(path: string): string;
    /** Present in Home Assistant 2025.10 and later. */
    formatEntityName?(state: HassEntity, parts: NamePart[]): string;
    /** A state in the user's language and number format, with its unit: "Kuiva", "5,3 °C". */
    formatEntityState: (entity: HassEntity, state?: string) => string;
}

export interface LovelaceCardConfig {
    type: string;
    [key: string]: unknown;
}
