/**
 * The card's visual editor: the layout and the stations with the names the card gives them, then the list's title, the
 * icon, the list's greatest height, which a card held to a height in a sections view has no use for, what the layout
 * shows, and the rows' tap, hold and double tap. The rows, height and scrollbar are set in YAML only.
 */
import { LitElement, css, html, nothing } from "lit";
import type { CSSResultGroup, TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { DEFAULT_LIST_ROWS, FIELDS, LAYOUTS, PLATFORM } from "./const";
import type { HomeAssistant } from "./hass";
import { heightStyle } from "./list-size";
import { browserLanguage, translate } from "./localize/localize";
import { stationsOf } from "./stations";
import type { Field, Layout, RoadConditionsCardConfig, StationConfig } from "./types";

interface SchemaEntry {
    name: string;
}

const DEFAULTS: Record<string, unknown> = { layout: "list" };

function schema(text: (key: string) => string) {
    return [
        {
            name: "layout",
            required: true,
            selector: { select: { mode: "dropdown", options: LAYOUTS.map((value) => ({ value, label: text(`editor.layout_${value}`) })) } },
        },
        {
            name: "stations",
            required: true,
            selector: {
                object: {
                    multiple: true,
                    label_field: "device",
                    description_field: "name",
                    fields: {
                        device: {
                            label: text("editor.device"),
                            required: true,
                            // The device classes of a station's sensors, as a station has only those it reports. The integration's
                            // other devices have none of them: feeds no class, departures timestamps. A port's restriction is an enum,
                            // as a station's grip and surface are, so enums are left out. A station with nothing but enums,
                            // should there be one, is then written in YAML.
                            selector: {
                                device: {
                                    entity: {
                                        integration: PLATFORM,
                                        domain: "sensor",
                                        device_class: ["temperature", "wind_speed", "precipitation_intensity", "distance"],
                                    },
                                },
                            },
                        },
                        // A field inside the object selector takes its helper from here; ha-form's computeHelper doesn't reach it.
                        name: { label: text("editor.name"), description: text("editor.name_helper"), selector: { text: {} } },
                    },
                },
            },
        },
    ];
}

/** What each layout shows of a station, so the editor offers only those. */
const LAYOUT_FIELDS: Record<Layout, readonly Field[]> = {
    list: ["grip", "road_warning", "road_temperature", "road_surface", "wind", "precipitation"],
    station: FIELDS,
    line: ["grip", "road_warning", "road_temperature", "wind"],
};

export function layoutFields(config: RoadConditionsCardConfig): readonly Field[] {
    return LAYOUT_FIELDS[config.layout ?? "list"] ?? FIELDS;
}

/**
 * The fields the editor ticks become the ones the configuration hides: those of the layout left unticked, and those
 * of other layouts as they were, so switching the layout back finds them hidden still.
 */
export function hiddenFields(config: RoadConditionsCardConfig, shown: readonly string[]): Field[] {
    const offered = layoutFields(config);
    return FIELDS.filter((field) => (offered.includes(field) ? !shown.includes(field) : (config.hide ?? []).includes(field)));
}

/** The fields after the stations' helper: the list's title, the icon, the list's height, what is shown and the rows' actions. */
function rest(config: RoadConditionsCardConfig, text: (key: string) => string) {
    const list = (config.layout ?? "list") === "list";
    const held = heightStyle(config, "grid") !== "";
    return [
        ...(list ? [{ name: "title", selector: { text: {} } }] : []),
        { name: "icon", selector: { icon: {} } },
        ...(list && !held ? [{ name: "list_rows", selector: { number: { min: 1, max: 20, step: 1, mode: "box" } } }] : []),
        {
            name: "shown",
            selector: {
                select: {
                    multiple: true,
                    mode: "list",
                    options: layoutFields(config).map((value) => ({ value, label: text(`labels.${value}`) })),
                },
            },
        },
        // Only the list's rows take a tap: one station's tiles open their own sensors, and the line opens its popup.
        ...(list
            ? [
                  {
                      type: "expandable",
                      name: "interactions",
                      flatten: true,
                      schema: [
                          { name: "tap_action", selector: { ui_action: { default_action: "more-info" } } },
                          { name: "hold_action", selector: { ui_action: { default_action: "none" } } },
                          { name: "double_tap_action", selector: { ui_action: { default_action: "none" } } },
                      ],
                  },
              ]
            : []),
    ];
}

/** A station with nothing but its device is written as the plain device id, so the configuration stays short. */
export function compactStations(stations: StationConfig[]): Array<string | StationConfig> {
    return stationsOf(stations).map((station) => (station.name ? { device: station.device, name: station.name } : station.device));
}

export class RoadConditionsCardEditor extends LitElement {
    @property({ attribute: false }) public hass?: HomeAssistant;
    @state() private config: RoadConditionsCardConfig = { type: "custom:road-conditions-card", stations: [] };

    public setConfig(config: RoadConditionsCardConfig): void {
        this.config = { ...config };
    }

    protected render(): TemplateResult | typeof nothing {
        if (!this.hass) {
            return nothing;
        }
        const data = this.data(this.config);
        // The first form edits every station as an object; plain device ids are expanded for it.
        return html`
            <ha-form
                .hass=${this.hass}
                .data=${{ ...data, stations: stationsOf(this.config.stations) }}
                .schema=${schema((key) => this.text(key))}
                .computeLabel=${(entry: SchemaEntry) => this.text(`editor.${entry.name}`)}
                @value-changed=${(event: CustomEvent<{ value: RoadConditionsCardConfig }>) => this.changed(event.detail.value)}
            ></ha-form>
            <!-- Home Assistant's list of objects shows no helper text, so the stations' one is drawn here, between the list and
                 the fields after it, which are a form of their own so it can sit there. -->
            <p class="helper">${this.text("editor.stations_helper")}</p>
            <ha-form
                class="rest"
                .hass=${this.hass}
                .data=${{ ...data, shown: layoutFields(this.config).filter((field) => !(this.config.hide ?? []).includes(field)) }}
                .schema=${rest(this.config, (key) => this.text(key))}
                .computeLabel=${(entry: SchemaEntry) => this.text(`editor.${entry.name}`)}
                .computeHelper=${(entry: SchemaEntry) => this.helper(entry.name)}
                @value-changed=${(event: CustomEvent<{ value: RoadConditionsCardConfig & { shown?: string[] } }>) => {
                    const { shown, ...value } = event.detail.value;
                    this.changed({ ...this.config, ...value, hide: hiddenFields(this.config, shown ?? []) });
                }}
            ></ha-form>
        `;
    }

    static get styles(): CSSResultGroup {
        return css`
            .helper {
                margin: 8px 0 0;
                padding: 0 16px;
                font-size: 12px;
                line-height: 1.4;
                color: var(--secondary-text-color);
            }

            /* As far from the paragraph as ha-form keeps its own fields apart. */
            ha-form.rest {
                display: block;
                margin-top: 24px;
            }
        `;
    }

    /** The configuration with the defaults filled in after its own keys, so an option set later goes to its end. */
    private data(config: RoadConditionsCardConfig): RoadConditionsCardConfig {
        const data: Record<string, unknown> = { ...config };
        for (const [key, value] of Object.entries({ ...DEFAULTS, list_rows: DEFAULT_LIST_ROWS })) {
            data[key] ??= value;
        }
        return data as RoadConditionsCardConfig;
    }

    private changed(value: RoadConditionsCardConfig): void {
        const config: RoadConditionsCardConfig = { ...value };
        config.stations = compactStations((config.stations ?? []) as StationConfig[]);
        // An empty title has none, as a space is the way to have none. An emptied number means the default.
        for (const key of ["title", "icon", "list_rows"] as const) {
            if (config[key] === "" || config[key] === undefined || config[key] === null) {
                delete config[key];
            }
        }
        if (config.list_rows === DEFAULT_LIST_ROWS) {
            delete config.list_rows;
        }
        if (config.hide?.length === 0) {
            delete config.hide;
        }
        // The defaults are shown in the form but left out of the configuration, so it stays short.
        for (const [key, value] of Object.entries(DEFAULTS)) {
            if (config[key] === value) {
                delete config[key];
            }
        }
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
    }

    private text(key: string): string {
        return translate(this.language(), key);
    }

    /** The fields' helpers, for the fields that have one. */
    private helper(name: string): string | undefined {
        const key = `editor.${name}_helper`;
        const helper = translate(this.language(), key);
        return helper === key ? undefined : helper;
    }

    private language(): string {
        return this.hass?.locale?.language ?? this.hass?.language ?? browserLanguage();
    }
}

if (!customElements.get("road-conditions-card-editor")) {
    customElements.define("road-conditions-card-editor", RoadConditionsCardEditor);
}

declare global {
    interface HTMLElementTagNameMap {
        "road-conditions-card-editor": RoadConditionsCardEditor;
    }
}
