import type { ActionConfig, LovelaceCardConfig } from "./hass";
import type { SizeConfig } from "./list-size";

/** A row for each station, one station's whole card, or a single row of the station with the least grip. */
export type Layout = "list" | "station" | "line";

/** What a station shows, each of which the config can hide. */
export type Field =
    "grip" | "road_warning" | "road_temperature" | "air_temperature" | "road_surface" | "wind" | "precipitation" | "visibility";

/** One road weather station: its device, and the name the card gives it. */
export interface StationConfig {
    device: string;
    /** Replaces the station's own name, which is long: "VT6 Kärki" for "Road 6 Lappeenranta, Kärki". */
    name?: string;
}

export interface RoadConditionsCardConfig extends LovelaceCardConfig, SizeConfig {
    /** Road weather station devices of digitraffic_live: a device id, or one with its name. */
    stations: Array<string | StationConfig>;
    layout?: Layout;
    /** The list's title. A title of only spaces is none. */
    title?: string;
    /** An icon in a disc before the list's title, and in the station's and the line's disc in place of the road. */
    icon?: string;
    /** Hides the list's scrollbar, leaving its fading edges. */
    hide_scrollbar?: boolean;
    hide?: Field[];
    tap_action?: ActionConfig;
    hold_action?: ActionConfig;
    double_tap_action?: ActionConfig;
}
