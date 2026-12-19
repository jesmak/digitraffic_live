/**
 * A dashboard card for the road weather stations of digitraffic_live. As a list, a row for each station: its name and
 * grade, its road weather warning, road temperature and surface, and its wind with a small scale. As one station, its
 * grade on a scale and its values as tiles. As a line, the station with the least grip, the others in a popup.
 *
 * The card finds a station's sensors through its device, by their translation keys, and leaves out whatever the
 * station doesn't measure. States are shown in the user's language through Home Assistant's own formatting.
 */
import { LitElement, html, nothing, svg } from "lit";
import type { CSSResultGroup, PropertyValues, TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { CARD_VERSION, DEFAULT_ICON, DEFAULT_LIST_ROWS, FIELDS, HEAVY, ICONS, LAYOUTS, LIST_MIN_ROWS, iconOf } from "./const";
import type { SensorKey } from "./const";
import "./editor";
import { ScrollFade, fadeStyles } from "./fade";
import type { HassEntity, HomeAssistant } from "./hass";
import {
    cardSize,
    filledHeights,
    gridRows,
    heightStyle,
    listHeight,
    removedOptions,
    rowsHeight,
    validHeight,
    validListRows,
    validRows,
} from "./list-size";
import { LANGUAGE_CODES, browserLanguage, translate } from "./localize/localize";
import { idsInfo, lookHeader, lookLine, lookMessage, lookScroll, markBar, problem } from "./look";
import {
    leastGrip,
    precipitation,
    reading,
    scale,
    showGusts,
    stationDevices,
    stationExists,
    stationName,
    stationSensors,
    stationsOf,
    windText,
} from "./stations";
import { cardStyles } from "./styles";
import type { Field, Layout, RoadConditionsCardConfig, StationConfig } from "./types";
import { WEATHER_ICONS } from "./weather-icons";

interface CardRegistration {
    type: string;
    name: string;
    description: string;
    documentationURL?: string;
    preview?: boolean;
}

type Sensors = Partial<Record<SensorKey, string>>;

/** One value of a station: its icon, what it is, what it reads, and the sensor its history is in. */
interface Value {
    key: string;
    icon: string;
    label: string;
    text: string;
    /** What a screen reader says for the value: what it is and what it reads. */
    spoken: string;
    entity: string;
    /** A road weather warning, or freezing or heavy precipitation: in the warning colour, and in the station's row too. */
    notable?: boolean;
    /** The wind's mean and gusts, each with its unit, for a tile too narrow for them on one line. */
    parts?: [string, string];
}

/** A station as the card shows it. */
interface Station {
    config: StationConfig;
    name: string;
    sensors: Sensors;
    condition?: HassEntity;
    grip?: HassEntity;
    warning?: Value;
    values: Value[];
    /** Why the station shows nothing: it isn't there, it has no sensors, or none has a reading. */
    trouble?: "no_station" | "no_sensors" | "no_readings";
}

/** Under this width of card its padding is 12 px rather than 16. */
const NARROW_PX = 400;
/** How far the line's popup keeps from the card, and from the window's edge. */
const TIP_GAP_PX = 6;
const TIP_EDGE_PX = 8;
/** The least height the popup's content is given, however little room the window has. */
const TIP_LEAST_PX = 120;
/** The least of a value that still shows cut short in a row. A value with less room goes whole. */
const LEAST_CUT_PX = 44;

/** Room for a measure read in fractions of a pixel, smaller than the 1/64 px a browser lays out in. */
const SLACK_PX = 0.01;

const px = (value: string | undefined): number => Number.parseFloat(value ?? "") || 0;

/** Whether a text is cut short in its box. */
const cut = (element: Element): boolean => element.scrollWidth > element.clientWidth + SLACK_PX;

export class RoadConditionsCard extends LitElement {
    @property({ attribute: false }) public hass?: HomeAssistant;
    /** "grid" in a sections view, as Home Assistant sets it. */
    @property({ attribute: false }) public layout?: string;
    @state() private config?: RoadConditionsCardConfig;
    @state() private narrow = false;
    /** The line's popup: shown by a hover or focus, or pinned by a click. */
    @state() private tip: "shown" | "pinned" | undefined;
    @state() private tipAbove = false;
    private sensorCache?: { entities: HomeAssistant["entities"]; byDevice: Map<string, Sensors> };
    private frame?: number;
    private observed?: Element;
    private readonly resizes = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(() => this.measureSoon());

    constructor() {
        super();
        // Fades the list's edges where it scrolls, through the card's own lifecycle.
        new ScrollFade(
            this,
            () => this.renderRoot.querySelectorAll<HTMLElement>("ha-card > .list"),
            () => this.config?.hide_scrollbar === true,
        );
    }

    public static getConfigElement(): HTMLElement {
        return document.createElement("road-conditions-card-editor");
    }

    /** Offers the first road weather station there is when the card is added from the picker. */
    public static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
        return { stations: hass ? stationDevices(hass).slice(0, 1) : [] };
    }

    public setConfig(config: RoadConditionsCardConfig): void {
        const language = browserLanguage();
        if (!config || (config.stations != null && !Array.isArray(config.stations))) {
            throw new Error(translate(language, "common.invalid_configuration"));
        }
        const stations = config.stations ?? [];
        // A station whose device is misspelt would otherwise vanish from the card without a word.
        if (stationsOf(stations).length !== stations.length) {
            throw new Error(translate(language, "common.station_without_device"));
        }
        const removed = removedOptions(config);
        if (removed.length > 0) {
            throw new Error(translate(language, "common.removed_options").replace("{options}", removed.join(", ")));
        }
        const badTypes =
            (config.layout != null && !LAYOUTS.includes(config.layout)) ||
            (config.title != null && typeof config.title !== "string") ||
            (config.icon != null && typeof config.icon !== "string") ||
            (config.icon_color != null && typeof config.icon_color !== "boolean") ||
            (config.hide_scrollbar != null && typeof config.hide_scrollbar !== "boolean") ||
            (config.hide != null && (!Array.isArray(config.hide) || config.hide.some((field) => !FIELDS.includes(field))));
        if (badTypes) {
            throw new Error(translate(language, "common.invalid_option"));
        }
        if (config.layout === "station" && stations.length > 1) {
            throw new Error(translate(language, "common.one_station"));
        }
        if (!validRows(config, LIST_MIN_ROWS)) {
            throw new Error(translate(language, "common.invalid_rows").replace("{min}", String(LIST_MIN_ROWS)));
        }
        if (!validHeight(config, LIST_MIN_ROWS)) {
            throw new Error(translate(language, "common.invalid_height").replace("{min}", String(rowsHeight(LIST_MIN_ROWS))));
        }
        if (!validListRows(config)) {
            throw new Error(translate(language, "common.invalid_list_rows"));
        }
        this.config = { ...config, stations };
        if (this.kind() !== "line") {
            this.closeTip();
        }
    }

    private kind(): Layout {
        return this.config?.layout ?? "list";
    }

    private shows(field: Field): boolean {
        return !this.config?.hide?.includes(field);
    }

    /** The station's tiles the config shows, in their order, each with its name and its icon. */
    private tileFields(): Array<[string, Field, string]> {
        const tiles: Array<[string, Field, string]> = [
            ["road", "road_temperature", ICONS.road_temperature],
            ["air", "air_temperature", ICONS.air_temperature],
            ["road_surface", "road_surface", ICONS.road_surface],
            ["wind", "wind", ICONS.wind],
            ["precipitation", "precipitation", "wi:cloud"],
            ["visibility", "visibility", ICONS.visibility],
        ];
        return tiles.filter(([, field]) => this.shows(field));
    }

    /**
     * One station's rows, from what the config shows: three tiles to a line, so up to three tiles take one line and more
     * take two, and the grade with its scale takes a row of its own. Without the grade the tiles are smaller, so that the
     * card is a row lower.
     */
    private stationRows(): number {
        const count = this.tileFields().length;
        const lines = count > 3 ? 2 : count > 0 ? 1 : 0;
        return this.shows("grip") ? 2 + lines : Math.max(2, 1 + lines);
    }

    /** The configuration with the card's own default for the list's greatest height. */
    private sized(): RoadConditionsCardConfig | Record<string, never> {
        return this.config ? { ...this.config, list_rows: this.config.list_rows ?? DEFAULT_LIST_ROWS } : {};
    }

    public getCardSize(): number {
        switch (this.kind()) {
            case "line":
                return 1;
            case "station":
                return Math.ceil(rowsHeight(this.stationRows()) / 50);
            default:
                return cardSize(this.sized());
        }
    }

    /**
     * A whole section, and never wider. Below 9 columns a station's name and values have too little room: at 6, a 320 px
     * phone with a section background leaves the card 140 px. One station is always four rows, and the line one.
     */
    public getGridOptions(): Record<string, unknown> {
        switch (this.kind()) {
            case "line":
                return { columns: 12, min_columns: 6, max_columns: 12, rows: 1, min_rows: 1, max_rows: 1 };
            case "station": {
                const rows = this.stationRows();
                return { columns: 12, min_columns: 12, max_columns: 12, rows, min_rows: rows, max_rows: rows };
            }
            default: {
                const rows = gridRows(this.config ?? {});
                return { columns: 12, min_columns: 9, max_columns: 12, min_rows: LIST_MIN_ROWS, ...(rows === undefined ? {} : { rows }) };
            }
        }
    }

    public connectedCallback(): void {
        super.connectedCallback();
        // Back on the page, the card is observed and measured again, as it was let go when it left.
        if (this.hasUpdated) {
            this.requestUpdate();
        }
        // A font that arrives after the card has measured changes its texts' widths but not the card's.
        void document.fonts?.ready.then(() => this.measureSoon());
    }

    public disconnectedCallback(): void {
        super.disconnectedCallback();
        this.resizes?.disconnect();
        this.observed = undefined;
        cancelAnimationFrame(this.frame ?? 0);
        this.closeTip();
    }

    protected shouldUpdate(changed: PropertyValues): boolean {
        const previous = changed.get("hass") as HomeAssistant | undefined;
        // A card moved to another place starts following its size again at its next render.
        if (!this.observed || !this.config || !this.hass || changed.size > 1 || !changed.has("hass") || !previous) {
            return true;
        }
        if (previous.entities !== this.hass.entities || previous.devices !== this.hass.devices) {
            return true;
        }
        // A new language or number format changes every text on the card.
        if (
            previous.locale !== this.hass.locale ||
            previous.language !== this.hass.language ||
            previous.formatEntityState !== this.hass.formatEntityState
        ) {
            return true;
        }
        // Home Assistant hands the card every state change in the house; only the stations' sensors matter.
        const ids = stationsOf(this.config.stations).flatMap((station) => Object.values(this.sensors(station.device)));
        return ids.some((id) => previous.states[id as string] !== this.hass?.states[id as string]);
    }

    /** A station's sensors, looked up again only when the entity registry changes, not on every state change. */
    private sensors(device: string): Sensors {
        const hass = this.hass as HomeAssistant;
        let cache = this.sensorCache;
        if (!cache || cache.entities !== hass.entities) {
            cache = { entities: hass.entities, byDevice: new Map() };
            this.sensorCache = cache;
        }
        let found = cache.byDevice.get(device);
        if (!found) {
            found = stationSensors(hass, device);
            cache.byDevice.set(device, found);
        }
        return found;
    }

    protected render(): TemplateResult | typeof nothing {
        if (!this.hass || !this.config) {
            return nothing;
        }
        const stations = stationsOf(this.config.stations).map((config) => this.station(config));
        switch (this.kind()) {
            case "line":
                return this.line(stations);
            case "station":
                return this.single(stations[0]);
            default:
                return this.list(stations);
        }
    }

    protected updated(): void {
        const card = this.renderRoot.querySelector("ha-card") ?? undefined;
        if (card !== this.observed) {
            if (this.observed) this.resizes?.unobserve(this.observed);
            if (card) this.resizes?.observe(card);
            this.observed = card;
        }
        // Before the frame is drawn, so nothing shows for a frame in a way it doesn't fit.
        this.fit();
        this.measureSoon();
    }

    // ---- What a station shows ----

    private station(config: StationConfig): Station {
        const hass = this.hass as HomeAssistant;
        const sensors = this.sensors(config.device);
        const exists = stationExists(hass, config);
        // Without the device its name would be its id.
        const name = exists ? stationName(hass, config) : config.name || this.text("editor.device");
        const condition = this.shows("grip") ? reading(hass, sensors.grip_condition) : undefined;
        const grip = this.shows("grip") ? reading(hass, sensors.grip) : undefined;
        const warningState = this.shows("road_warning") ? reading(hass, sensors.road_warning) : undefined;
        const warning =
            warningState && warningState.state !== "ok" ? this.value("road_warning", warningState, ICONS.road_warning, true) : undefined;
        const values = this.values(sensors).filter((value) => this.shows(value.key as Field));
        let trouble: Station["trouble"];
        if (!exists) {
            trouble = "no_station";
        } else if (Object.keys(sensors).length === 0) {
            trouble = "no_sensors";
        } else if (!condition && !warningState && values.length === 0) {
            // The integration keeps its sensors when it can't reach the station; they are all unavailable then.
            trouble = "no_readings";
        }
        return { config, name, sensors, condition, grip, warning, values, trouble };
    }

    private value(key: string, entity: HassEntity, icon: string, notable = false, text = this.format(entity)): Value {
        const label = this.text(`labels.${key}`);
        return { key, icon, label, text, spoken: `${label} ${text}`, entity: entity.entity_id, notable };
    }

    /** The station's values in the order they are shown, leaving out what it doesn't measure. */
    private values(sensors: Sensors): Value[] {
        const hass = this.hass as HomeAssistant;
        const values: Value[] = [];
        for (const key of ["road_temperature", "air_temperature", "road_surface"] as const) {
            const entity = reading(hass, sensors[key]);
            if (entity) {
                values.push(this.value(key, entity, ICONS[key]));
            }
        }
        const speed = reading(hass, sensors.wind_speed);
        if (speed) {
            const gustsEntity = reading(hass, sensors.wind_gusts);
            const gusts = gustsEntity && showGusts(speed, gustsEntity) ? this.format(gustsEntity) : undefined;
            const unit =
                speed.attributes.unit_of_measurement === gustsEntity?.attributes.unit_of_measurement
                    ? speed.attributes.unit_of_measurement
                    : undefined;
            const shown = this.format(speed);
            const wind = this.value("wind", speed, ICONS.wind, false, windText(shown, gusts, unit as string | undefined));
            if (gusts) {
                wind.parts = [shown, gusts];
            }
            values.push(wind);
        }
        const code = reading(hass, sensors.precipitation);
        const type = reading(hass, sensors.precipitation_type);
        if (code || type) {
            // A short word fits the tile; the full description and the amount are in the tooltip.
            const shown = precipitation(type?.state, code?.state);
            const entity = (type ?? code) as HassEntity;
            const intensity = reading(hass, sensors.rain_intensity);
            // The type doesn't say how heavy it is, so the tooltip names heavy precipitation by its amount code too.
            const described = [
                entity,
                ...(type && code && HEAVY.includes(code.state) ? [code] : []),
                ...(intensity && Number(intensity.state) > 0 ? [intensity] : []),
            ];
            const label = `${this.text("labels.precipitation")}: ${described.map((part) => this.format(part)).join(", ")}`;
            values.push({
                key: "precipitation",
                notable: shown.notable,
                icon: shown.icon,
                label,
                text: shown.text ? this.text(`precipitation.${shown.text}`) : this.format(entity),
                // The label already says it all; the short word would be heard twice.
                spoken: label,
                entity: entity.entity_id,
            });
        }
        const visibility = reading(hass, sensors.visibility);
        if (visibility) {
            values.push(this.value("visibility", visibility, ICONS.visibility));
        }
        return values;
    }

    private find(station: Station, key: string): Value | undefined {
        return station.values.find((value) => value.key === key);
    }

    // ---- The header and problems ----

    /** The icon in its disc, in the colour of the least grip among the stations given. */
    private disc(stations: Station[]): TemplateResult | typeof nothing {
        const config = this.config as RoadConditionsCardConfig;
        const icon = iconOf(config);
        const condition = stations[leastGrip(stations.map((station) => station.condition?.state))]?.condition?.state;
        const tone = condition && config.icon_color !== false ? `--look-state: var(--road-${condition.replace(/_/g, "-")})` : "";
        return icon ? html`<span class="look-disc" style=${tone}><ha-icon icon=${icon}></ha-icon></span>` : nothing;
    }

    /**
     * What keeps the whole card from showing anything: no station chosen, none of them there, or on one station and the
     * line none with a reading. The list says the last in each station's row, under its name.
     */
    private reason(stations: Station[], beside = false): TemplateResult | undefined {
        if (stations.length === 0) {
            return problem("setup", this.text("common.choose_stations"), { beside });
        }
        if (stations.every((station) => station.trouble === "no_station")) {
            const text = this.text(stations.length === 1 ? "common.no_station" : "common.no_stations");
            const ids = stations.map((station) => station.config.device);
            return problem("missing", text.replace("{count}", String(ids.length)), { ids, beside });
        }
        if (this.kind() === "list" || stations.some((station) => !station.trouble)) {
            return undefined;
        }
        return stations.some((station) => station.trouble === "no_readings")
            ? problem("unavailable", this.text("common.no_readings"), { beside })
            : problem("missing", this.text("common.no_sensors"), { beside });
    }

    /** The header over a card with no station to show, with only the icon and the title or name the configuration has. */
    private ownHeader(): TemplateResult | typeof nothing {
        const config = this.config as RoadConditionsCardConfig;
        const title = (this.kind() === "station" ? stationsOf(config.stations)[0]?.name : config.title)?.trim();
        const icon = config.icon?.trim();
        return title || icon
            ? html`<div class="look-header">
                  ${icon ? html`<span class="look-disc"><ha-icon icon=${icon}></ha-icon></span>` : nothing}
                  ${title ? html`<div class="look-title" title=${title}>${title}</div>` : nothing}
              </div>`
            : nothing;
    }

    // ---- The list ----

    /** The card's title, the default one when it has none, or none for a title of only spaces. */
    private titleText(): string {
        return (this.config?.title ?? this.text("common.title")).trim();
    }

    private list(stations: Station[]): TemplateResult {
        const config = this.config as RoadConditionsCardConfig;
        const held = heightStyle(config, this.layout) !== "";
        const classes = ["full", held ? "held" : "follows", this.narrow && "narrow"].filter(Boolean).join(" ");
        const lines = 1 + this.rowLines().filter(Boolean).length;
        const least = 20 * lines + 2 * (lines - 1) + 12;
        const style = [heightStyle(config, this.layout) || `--road-list: ${listHeight(this.sized())}px`, `--road-row: ${least}px`].join(
            "; ",
        );
        const reason = this.reason(stations);
        if (reason) {
            return html`<ha-card class=${classes} style=${style} lang=${this.textLanguage()}>${this.ownHeader()} ${reason}</ha-card>`;
        }
        const title = this.titleText();
        const disc = this.disc(stations);
        const headed = title !== "" || disc !== nothing;
        return html`<ha-card class=${classes} style=${style} lang=${this.textLanguage()}>
            ${
                headed
                    ? html`<div class="look-header">
                          ${disc}
                          <div class="look-title" title=${title}>${title}</div>
                      </div>`
                    : nothing
            }
            <div class="list look-scroll ${headed ? "" : "headless"}">${stations.map((station) => this.row(station))}</div>
        </ha-card>`;
    }

    /**
     * A station as a row of three lines: its name and grade, then its road weather warning, road temperature and surface,
     * then its wind and any freezing or heavy precipitation, with the small scale at the end. A value that doesn't fit
     * goes whole, as `fit` measures, so the whole of them is the second and third lines' tooltip. It opens the station's
     * grip condition, or its road temperature without one.
     */
    private row(station: Station): TemplateResult {
        const second = station.trouble
            ? []
            : [station.warning, this.find(station, "road_temperature"), this.find(station, "road_surface")].filter(
                  (value): value is Value => !!value,
              );
        const precip = this.find(station, "precipitation");
        const third = station.trouble
            ? []
            : [this.find(station, "wind"), precip?.notable ? precip : undefined].filter((value): value is Value => !!value);
        const spoken = [
            station.name,
            this.gradeText(station),
            ...second.map((value) => value.spoken),
            ...third.map((value) => value.spoken),
        ]
            .filter(Boolean)
            .join(", ");
        const [hasSecond, hasThird] = this.rowLines();
        const why = station.trouble ? this.text(`common.${station.trouble}`) : "";
        const message = why
            ? html`<span class="row-message" title=${why}>${why}</span>${
                      station.trouble === "no_station" ? idsInfo([station.config.device]) : nothing
                  }`
            : undefined;
        const content = html`
            <span class="ln first">
                <span class="row-name" title=${station.name}>${station.name}</span>
                ${this.grade(station)}
            </span>
            ${
                hasSecond
                    ? html`<span class="ln">
                          ${message ?? html`<span class="vals" title=${second.map((value) => value.spoken).join(", ")}>${second.map((value) => this.inline(value))}</span>`}
                      </span>`
                    : nothing
            }
            ${
                hasThird
                    ? html`<span class="ln">
                          ${
                              message && !hasSecond
                                  ? message
                                  : html`<span class="vals" title=${third.map((value) => value.spoken).join(", ")}
                                        >${third.map((value) => this.inline(value))}</span
                                    >`
                          }
                          ${station.condition ? this.scale(station.condition.state, "small") : nothing}
                      </span>`
                    : nothing
            }
        `;
        const target = station.sensors.grip_condition ?? station.sensors.road_temperature;
        return target
            ? html`<button class="row" aria-label=${spoken} @click=${() => this.moreInfo(target)}>${content}</button>`
            : html`<div class="row">${content}</div>`;
    }

    /**
     * Which of a row's second and third lines the config leaves anything on. A row is 76 to 88 px with all three lines,
     * and 22 px less for each line it goes without.
     */
    private rowLines(): [boolean, boolean] {
        return [
            this.shows("road_warning") || this.shows("road_temperature") || this.shows("road_surface"),
            this.shows("wind") || this.shows("precipitation") || this.shows("grip"),
        ];
    }

    private inline(value: Value): TemplateResult {
        return html`<span class="val ${value.notable ? "notable" : ""}" title=${value.label}>${this.icon(value.icon)}${value.text}</span>`;
    }

    /** The grade in its colour and the grip after it. A station without a grip reading has neither. */
    private grade(station: Station): TemplateResult | typeof nothing {
        if (!station.condition) {
            return nothing;
        }
        const text = this.format(station.condition);
        return html`<span class="row-grade grip-${station.condition.state}" title=${text}
            ><span class="grade-word">${text}</span
            >${station.grip ? html`<span class="grip">${this.format(station.grip)}</span>` : nothing}</span
        >`;
    }

    private gradeText(station: Station): string {
        if (!station.condition) {
            return "";
        }
        return station.grip ? `${this.format(station.condition)} ${this.format(station.grip)}` : this.format(station.condition);
    }

    // ---- One station ----

    /**
     * One station's card, its rows from what the config shows (`stationRows`): its name with its road weather warning, the
     * grade on the scale, and the tiles, a dash in a tile with no reading. Each tile opens its sensor.
     */
    private single(station: Station | undefined): TemplateResult {
        const style = `height: ${rowsHeight(this.stationRows())}px`;
        const classes = ["station", this.narrow && "narrow", !this.shows("grip") && "compact"].filter(Boolean).join(" ");
        const reason = this.reason(station ? [station] : []);
        if (!station || station.trouble === "no_station") {
            return html`<ha-card class=${classes} style=${style} lang=${this.textLanguage()}>${this.ownHeader()} ${reason}</ha-card>`;
        }
        const header = html`<div class="look-header">
            ${this.disc([station])}
            <div class="look-title" title=${station.name}>${station.name}</div>
            ${
                station.warning
                    ? html`<button class="pill warn" title=${station.warning.spoken} @click=${() => this.moreInfo(station.warning?.entity)}>
                          <ha-icon icon=${ICONS.road_warning}></ha-icon>${station.warning.text}
                      </button>`
                    : nothing
            }
        </div>`;
        if (reason) {
            return html`<ha-card class=${classes} style=${style} lang=${this.textLanguage()}>${header} ${reason}</ha-card>`;
        }
        const condition = station.condition;
        const tiles = this.tileFields();
        return html`<ha-card class=${classes} style=${style} lang=${this.textLanguage()}>
            ${header}
            ${
                condition
                    ? html`<div class="gauge">
                          <button class="grade grip-${condition.state}" @click=${() => this.moreInfo(condition.entity_id)}>
                              <span class="grade-word" title=${this.format(condition)}>${this.format(condition)}</span>
                              ${station.grip ? html`<span class="grip">${this.format(station.grip)}</span>` : nothing}
                          </button>
                          ${this.scale(condition.state, "large")}
                      </div>`
                    : nothing
            }
            ${
                tiles.length > 0
                    ? html`<div class="tiles count-${tiles.length}">
                          ${tiles.map(([name, field, icon]) => this.tile(name, icon, this.find(station, field)))}
                      </div>`
                    : nothing
            }
        </ha-card>`;
    }

    private tile(name: string, icon: string, value: Value | undefined): TemplateResult {
        const label = name === "road" || name === "air" ? this.text(`tiles.${name}`) : this.text(`labels.${name}`);
        const head = html`<span class="tile-name">${this.icon(value?.icon ?? icon)}<span>${label}</span></span>`;
        if (!value) {
            return html`<div class="tile none">${head}<span class="tile-value">–</span></div>`;
        }
        let shown: TemplateResult;
        if (value.parts) {
            // Both ways laid out in one cell, so the one line is measured whichever is shown.
            shown = html`<span class="tile-value wind">
                <span class="one">${value.text}</span>
                <span class="two"
                    ><span>${value.parts[0]}</span
                    ><span class="gusts" title=${this.text("labels.gusts")}>${value.parts[1]}${this.icon(ICONS.gusts)}</span></span
                >
            </span>`;
        } else if (name === "road_surface" || name === "precipitation") {
            // A text that may need two lines, or three without the tile's name.
            shown = html`<span class="tile-value text ${value.notable ? "notable" : ""}"
                ><span class="text-icon">${this.icon(value.icon)}</span>${value.text}<span class="measure" aria-hidden="true"
                    >${value.text}</span
                ></span
            >`;
        } else {
            shown = html`<span class="tile-value ${value.notable ? "notable" : ""}">${value.text}</span>`;
        }
        return html`<button
            class="tile ${name}"
            title=${value.label}
            aria-label=${value.spoken}
            @click=${() => this.moreInfo(value.entity)}
        >
            ${head}${shown}
        </button>`;
    }

    // ---- The line ----

    /**
     * One row: the station with the least grip by name, with its grade, its road temperature and how many stations have
     * a road weather warning at the right. The disc is in its grade's colour. The rest opens a popup of every station.
     */
    private line(stations: Station[]): TemplateResult {
        const reason = this.reason(stations, true);
        if (reason) {
            return html`<ha-card class="line look-line" lang=${this.textLanguage()}>${reason}</ha-card>`;
        }
        const least = leastGrip(stations.map((station) => station.condition?.state));
        // Without any grip the first station that has something to show.
        const station = stations[least] ?? stations.find((item) => !item.trouble)!;
        const warned = stations.filter((item) => item.warning).length;
        const temperature = this.find(station, "road_temperature");
        const warnings = this.text(warned === 1 ? "line.warnings_one" : "line.warnings_other").replace("{count}", String(warned));
        const parts = [
            station.condition
                ? html`<span class="line-grade grip-${station.condition.state}">${this.format(station.condition)}</span>`
                : undefined,
            temperature ? html`<span class="line-part" title=${temperature.label}>${temperature.text}</span>` : undefined,
            warned ? html`<span class="line-part notable" title=${warnings}>${this.icon(ICONS.road_warning)}${warned}</span>` : undefined,
        ].filter((part) => part !== undefined);
        const spoken = [station.name, this.gradeText(station), temperature?.spoken, warned ? warnings : ""].filter(Boolean).join(", ");
        return html`<ha-card class="line" lang=${this.textLanguage()}>
            <div class="look-line look-line-inset">
                ${this.disc(stations)}
                <span class="look-line-main" title=${station.name}>${station.name}</span>
                <button
                    class="line-tip-target ${this.tip === "pinned" ? "open" : ""}"
                    aria-expanded=${this.tip === "pinned" ? "true" : "false"}
                    aria-label=${spoken}
                    @pointerenter=${() => !this.tip && (this.tip = "shown")}
                    @pointerleave=${() => this.tip === "shown" && (this.tip = undefined)}
                    @focus=${(event: FocusEvent) => (event.target as HTMLElement).matches(":focus-visible") && !this.tip && (this.tip = "shown")}
                    @blur=${() => this.tip === "shown" && (this.tip = undefined)}
                    @click=${this.tipClick}
                >
                    <span class="line-rest"
                        >${parts.map((part, index) => html`${index ? html`<span class="sep">·</span>` : nothing}${part}`)}</span
                    >
                </button>
                ${this.tipBox(stations)}
            </div>
        </ha-card>`;
    }

    /** The line's popup: a block for every station, its name, grade, road temperature and wind, and its warning as a panel. */
    private tipBox(stations: Station[]): TemplateResult {
        return html`<div class="tip ${this.tip ?? ""} ${this.tipAbove ? "above" : ""}" ?hidden=${!this.tip} role="tooltip">
            <div class="tip-in look-scroll">
                ${stations.map((station) => {
                    const facts = station.trouble
                        ? [this.text(`common.${station.trouble}`)]
                        : [
                              this.gradeText(station),
                              this.find(station, "road_temperature")?.spoken,
                              this.find(station, "wind")?.spoken,
                          ].filter(Boolean);
                    const tone = station.condition ? `color: var(--road-${station.condition.state.replace(/_/g, "-")})` : "";
                    return html`<div class="tip-block">
                        <div class="tip-title"><ha-icon icon=${DEFAULT_ICON} style=${tone}></ha-icon><span>${station.name}</span></div>
                        <div class="tip-text">${facts.join(" · ")}</div>
                        ${
                            station.warning
                                ? html`<div class="tip-panel"><ha-icon icon=${ICONS.road_warning}></ha-icon>${station.warning.spoken}</div>`
                                : nothing
                        }
                    </div>`;
                })}
            </div>
        </div>`;
    }

    /** A click or a tap on the rest pins the popup, or closes it again. */
    private readonly tipClick = (event: MouseEvent): void => {
        event.stopPropagation();
        if (this.tip === "pinned") {
            this.closeTip();
            return;
        }
        this.tip = "pinned";
        document.addEventListener("click", this.outsideClick, true);
    };

    private closeTip(): void {
        this.tip = undefined;
        document.removeEventListener("click", this.outsideClick, true);
    }

    /** A click anywhere else on the page closes a pinned popup. */
    private readonly outsideClick = (event: MouseEvent): void => {
        if (!event.composedPath().includes(this)) {
            this.closeTip();
        }
    };

    /**
     * The popup under the line, or over it where the window has no room below and more above. It is never taller than the
     * room on its side, and scrolls past that, so it stays inside the window.
     */
    private placeTip(card: HTMLElement): void {
        const tip = card.querySelector<HTMLElement>(".tip");
        const inner = tip?.querySelector<HTMLElement>(".tip-in");
        if (!tip || !inner || !this.tip) {
            return;
        }
        const box = card.getBoundingClientRect();
        const below = window.innerHeight - box.bottom - TIP_GAP_PX - TIP_EDGE_PX;
        const over = box.top - TIP_GAP_PX - TIP_EDGE_PX;
        // The box's own padding and border, around its content's full height, which a scroll height gives whatever the cap.
        const frame = tip.offsetHeight - inner.clientHeight;
        const above = inner.scrollHeight + frame > below && over > below;
        inner.style.maxHeight = `${Math.max((above ? over : below) - frame, TIP_LEAST_PX)}px`;
        markBar(this, inner);
        if (above !== this.tipAbove) {
            this.tipAbove = above;
        }
    }

    // ---- Parts ----

    private scale(condition: string, size: "large" | "small"): TemplateResult {
        return html`<div class="scale ${size}" aria-hidden="true">
            ${scale(condition).map((part) => html`<span class="part grip-${part.condition} ${part.lit ? "lit" : ""}"></span>`)}
        </div>`;
    }

    /** A Weather Icons glyph drawn inline ("wi:rain"), or a Material Design Icon through Home Assistant. */
    private icon(name: string): TemplateResult {
        if (name.startsWith("wi:")) {
            return html`<svg class="icon" data-icon=${name} viewBox="0 0 30 30" aria-hidden="true">
                ${svg`<path d=${WEATHER_ICONS[name.slice(3)] ?? ""}></path>`}
            </svg>`;
        }
        return html`<ha-icon class="icon" data-icon=${name} icon=${name}></ha-icon>`;
    }

    // ---- Measuring ----

    /** Measured after every render and every change in the card's size, on the next frame and once however often it is asked. */
    private measureSoon(): void {
        cancelAnimationFrame(this.frame ?? 0);
        this.frame = requestAnimationFrame(() => {
            const card = this.renderRoot.querySelector<HTMLElement>("ha-card");
            const width = card?.offsetWidth ?? 0;
            if (!card || width === 0) {
                return;
            }
            if (this.kind() !== "line" && width < NARROW_PX !== this.narrow) {
                this.narrow = !this.narrow;
                return;
            }
            this.fit();
            if (this.kind() === "line") {
                this.placeTip(card);
            } else if (this.kind() === "list") {
                markBar(this, card.querySelector<HTMLElement>(".look-scroll"));
                this.fillRows(card);
            }
        });
    }

    /**
     * Everything that gives way where it doesn't fit, each measured laid out as it would be with room enough: a row's
     * values, the first that doesn't fit cut short while enough of it shows and the rest gone, the wind's tile on two
     * lines, and the road surface's and precipitation's on two, or on three without their tile's name. None of it changes a height.
     */
    private fit(): void {
        const root = this.renderRoot;
        root.querySelectorAll<HTMLElement>(".vals").forEach((vals) => {
            const values = [...vals.children] as HTMLElement[];
            values.forEach((value) => value.classList.remove("cut", "gone"));
            const end = vals.getBoundingClientRect().right;
            let over = false;
            for (const value of values) {
                if (over) {
                    value.classList.add("gone");
                    continue;
                }
                const box = value.getBoundingClientRect();
                if (box.right <= end + SLACK_PX) {
                    continue;
                }
                over = true;
                value.classList.add(end - box.left >= LEAST_CUT_PX ? "cut" : "gone");
            }
        });
        root.querySelectorAll<HTMLElement>(".tile-value.wind").forEach((wind) => {
            const one = wind.querySelector<HTMLElement>(".one");
            wind.classList.toggle("split", !!one && cut(one));
        });
        root.querySelectorAll<HTMLElement>(".tile-value.text").forEach((text) => {
            const tile = text.closest(".tile");
            const measure = text.querySelector<HTMLElement>(".measure");
            text.classList.remove("split");
            tile?.classList.remove("bare");
            if (!measure || text.scrollWidth <= text.clientWidth + SLACK_PX) {
                return;
            }
            text.classList.add("split");
            // The measure is the text at the split size, the value's width, wrapped: its lines are its height over its line's.
            const lines = Math.round(measure.offsetHeight / px(getComputedStyle(measure).lineHeight));
            tile?.classList.toggle("bare", lines > 2);
        });
    }

    /**
     * Following its content in a sections view, the card ends on a whole row, so the cards under it stay on the rows. What
     * that leaves over goes to a list that scrolls, and otherwise is under the list.
     */
    private fillRows(card: HTMLElement): void {
        const list = card.querySelector<HTMLElement>(":scope > .list");
        if (this.layout !== "grid" || heightStyle(this.config ?? {}, this.layout) !== "") {
            card.style.minHeight = "";
            list?.style.removeProperty("max-height");
            return;
        }
        if (!list) {
            // A problem in the list's place fills whatever height there is, so it is given the list's least.
            card.style.minHeight = `${rowsHeight(LIST_MIN_ROWS)}px`;
            return;
        }
        // Measured with the rows at their least, so the card takes another row only when they can't give way any further.
        card.style.minHeight = "";
        list.style.removeProperty("max-height");
        list.classList.add("measuring");
        const box = card.getBoundingClientRect();
        const style = getComputedStyle(card);
        const foot = px(style.paddingBottom) + px(style.borderBottomWidth);
        const listBox = list.getBoundingClientRect();
        // A scroll height is a whole number, so a list that shows all of its content is measured by its box.
        const tall = list.scrollHeight > list.clientHeight ? list.scrollHeight : listBox.height;
        const rest = listBox.top - box.top + foot;
        const fill = filledHeights(rest, tall, listHeight(this.sized()));
        list.classList.remove("measuring");
        card.style.minHeight = `${fill.card}px`;
        // Held to the card's whole rows, as rows that grow back to their full height would otherwise push it past them.
        list.style.maxHeight = `${fill.list ?? fill.card - rest}px`;
    }

    // ---- Texts ----

    /** A state as Home Assistant shows it, in the user's language and with its unit. */
    private format(entity: HassEntity): string {
        return (this.hass as HomeAssistant).formatEntityState(entity);
    }

    private moreInfo(entityId: string | undefined): void {
        if (entityId) {
            this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
        }
    }

    private text(key: string): string {
        return translate(this.language(), key);
    }

    private language(): string {
        return this.hass?.locale?.language ?? this.hass?.language ?? browserLanguage();
    }

    /** The language the card's texts are in: the viewer's when the card has it, otherwise English, which it falls back to. */
    private textLanguage(): string {
        const code = this.language().split(/[-_]/)[0].toLowerCase();
        return LANGUAGE_CODES.includes(code) ? code : "en";
    }

    static get styles(): CSSResultGroup {
        return [lookHeader, lookScroll, lookLine, lookMessage, fadeStyles, cardStyles];
    }
}

// Anyone who installed the card on its own before it came with the integration may still load that copy too, as a
// dashboard resource of its own. Whichever loads first is the card, and the other stays out of the way.
if (!customElements.get("road-conditions-card")) {
    console.info(
        `%c  ROAD-CONDITIONS-CARD \n%c  ${CARD_VERSION}    `,
        "color: orange; font-weight: bold; background: black",
        "color: white; font-weight: bold; background: dimgray",
    );

    const registry = window as unknown as { customCards?: CardRegistration[] };
    registry.customCards = registry.customCards ?? [];
    registry.customCards.push({
        type: "road-conditions-card",
        name: translate(browserLanguage(), "common.name"),
        description: translate(browserLanguage(), "common.description"),
        documentationURL: "https://github.com/jesmak/digitraffic_live#road-conditions-card",
        preview: true,
    });
    customElements.define("road-conditions-card", RoadConditionsCard);
}

declare global {
    interface HTMLElementTagNameMap {
        "road-conditions-card": RoadConditionsCard;
    }
}
