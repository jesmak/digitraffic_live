/**
 * A dashboard card for the road cameras of digitraffic_live: the newest picture of each view in a grid, and one timeline
 * that takes them all back through the last 24 hours. A tapped picture takes the grid's place, with the camera's other
 * views as pills, and the card's height stays the same.
 *
 * The newest pictures come through Home Assistant. The list of earlier ones comes from the integration's
 * `camera_history` command, asked for only once someone looks back, and the browser loads those pictures straight from
 * Digitraffic: small ones on the move, and the enlarged one whole once the timeline stops.
 */
import { LitElement, css, html, nothing } from "lit";
import type { CSSResultGroup, PropertyValues, TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import {
    DAY,
    STEP,
    cameraOf,
    cameraViews,
    hasFullTimeline,
    heightOf,
    iconOf,
    nameOf,
    newestTime,
    pictureAt,
    rowsOf,
    shortName,
    stepAt,
    viewsBeside,
    viewsOf,
    wholeName,
} from "./cameras";
import type { Picture, RoadCamerasCardConfig } from "./cameras";
import { CARD_VERSION, PLATFORM } from "./const";
import { daylight, lightOf } from "./daylight";
import type { HomeAssistant } from "./hass";
import { browserLanguage, translate } from "./localize/localize";
import { idsInfo, lookHeader, lookMessage, lookPills, problem } from "./look";
import { Pictures } from "./pictures";
import "./road-cameras-editor";
import { SideScroll, sideScrollStyles } from "./side-scroll";

/** Why a view shows no picture, by the key of its text. */
type NoPicture = "not_found" | "not_camera" | "no_new" | "no_picture";

/** The last day's pictures of a camera's views, by their entities, and the newest picture there was when it was read. */
interface History {
    newest: number;
    pictures: Record<string, Picture[]>;
}

const ICONS: Record<NoPicture, string> = {
    not_found: "mdi:help-circle-outline",
    not_camera: "mdi:help-circle-outline",
    no_new: "mdi:cloud-off-outline",
    no_picture: "mdi:cloud-off-outline",
};

/** The least time a step is shown while playing. A step also waits for its pictures. */
const PLAY_MS = 170;
/** How long the timeline has stood still when the enlarged picture is loaded whole. */
const STILL_MS = 400;
/** Left in the past, the card goes back to the newest pictures, so that an old road isn't taken for the road now. */
const IDLE_MS = 5 * 60_000;
const MINUTE_MS = 60_000;
/** A newest picture older than this, in seconds, tells its age. The cameras take one every ten minutes. */
const OLD = 90 * 60;
/** A touch moves the timeline only after this far sideways, so a page scrolled from on top of it changes nothing. */
const TOUCH_SLACK_PX = 6;
/** How far from 16:9 a picture's shape may be and still fill the enlarged picture's place, cut at its edges. */
const NEAR_SHAPE = 0.1;

/** Whether the view itself is wrong, rather than its picture missing. */
const isWrong = (without: NoPicture | undefined): boolean => without === "not_found" || without === "not_camera";

const clocks = new Map<string, Intl.DateTimeFormat>();

export class RoadCamerasCard extends LitElement {
    @property({ attribute: false }) public hass?: HomeAssistant;
    /** Home Assistant sets "grid" in a sections view, where the card fills its rows. */
    @property({ attribute: false }) public layout?: string;

    @state() private config?: RoadCamerasCardConfig;
    /** The view enlarged, or nothing while the grid is shown. */
    @state() private enlarged?: string;
    /** The time looked at, in seconds, or nothing for the newest pictures. */
    @state() private at: number | null = null;
    @state() private playing = false;
    @state() private still = true;
    @state() private now = Date.now() / 1000;

    private readonly pictures = new Pictures(() => this.pictureLoaded());
    private readonly histories = new Map<string, History>();
    /** The cameras whose history is on its way, and those whose last read failed, with the newest picture there was then. */
    private readonly asking = new Set<string>();
    private readonly failed = new Map<string, number>();
    /** The view whose tile was tapped, which the focus goes back to from any of the camera's views. */
    private opened?: string;
    private stepDue = false;
    private player?: ReturnType<typeof setTimeout>;
    private stillTimer?: ReturnType<typeof setTimeout>;
    private idleTimer?: ReturnType<typeof setTimeout>;
    private minutes?: ReturnType<typeof setInterval>;

    constructor() {
        super();
        new SideScroll(this, () => this.renderRoot.querySelectorAll<HTMLElement>(".look-side-scroll"));
    }

    public static getConfigElement(): HTMLElement {
        return document.createElement("road-cameras-card-editor");
    }

    /** Offers the first few views there are when the card is added from the picker. */
    public static getStubConfig(hass?: HomeAssistant): Record<string, unknown> {
        return { entities: hass ? cameraViews(hass).slice(0, 4) : [] };
    }

    public setConfig(config: RoadCamerasCardConfig): void {
        const entities: unknown = config?.entities;
        const isView = (view: unknown) => typeof (typeof view === "object" ? (view as { entity?: unknown })?.entity : view) === "string";
        if (!config || (entities != null && !(Array.isArray(entities) && entities.every(isView)))) {
            throw new Error(translate(browserLanguage(), "cameras.invalid_configuration"));
        }
        this.config = {
            ...config,
            // YAML reads a title or a name such as 2026 as a number.
            entities: viewsOf(config.entities).map(({ entity, name }) => ({ entity, name: name == null ? undefined : String(name) })),
            title: config.title == null ? undefined : String(config.title),
            icon: typeof config.icon === "string" ? config.icon : undefined,
        };
        this.enlarged = undefined;
    }

    /** In units of 50 px, for a masonry view. */
    public getCardSize(): number {
        return Math.ceil(this.config ? heightOf(this.config) / 50 : 1);
    }

    /** The height follows from the number of views, so its rows can't be changed. Narrower than a section, the names would be cut. */
    public getGridOptions(): Record<string, number> {
        const rows = this.config ? rowsOf(this.config) : 6;
        return { columns: 12, min_columns: 12, max_columns: 12, rows, min_rows: rows, max_rows: rows };
    }

    public connectedCallback(): void {
        super.connectedCallback();
        this.now = Date.now() / 1000;
        this.minutes = setInterval(() => (this.now = Date.now() / 1000), MINUTE_MS);
    }

    public disconnectedCallback(): void {
        super.disconnectedCallback();
        clearInterval(this.minutes);
        this.goLive();
    }

    protected shouldUpdate(changed: PropertyValues): boolean {
        const before = changed.get("hass") as HomeAssistant | undefined;
        const { hass } = this;
        if (changed.size > 1 || !before || !hass) {
            return true;
        }
        const parts = ["locale", "language", "entities", "devices", "config", "formatEntityName"] as const;
        return parts.some((part) => before[part] !== hass[part]) || this.known().some((view) => before.states[view] !== hass.states[view]);
    }

    protected willUpdate(changed: PropertyValues): void {
        const { hass } = this;
        if (!hass || !this.config) {
            return;
        }
        if (changed.has("hass")) {
            this.now = Date.now() / 1000;
        }
        if (this.at !== null && this.at < this.end - DAY) {
            this.at = this.end - DAY;
        }
        for (const view of this.visible()) {
            this.wantPicture(hass, view);
        }
    }

    protected updated(changed: PropertyValues): void {
        // A new picture was taken while the history is in use, so it is read again.
        if (changed.has("hass") && (this.at !== null || this.enlarged)) {
            void this.askHistory();
        }
    }

    protected render(): TemplateResult | typeof nothing {
        const { config, hass } = this;
        if (!config || !hass) {
            return nothing;
        }
        const height = this.layout === "grid" ? "100%" : `${heightOf(config)}px`;
        return html`<ha-card style="height: ${height}" @keydown=${this.keyPressed}>
            ${this.renderHeader(config)}${this.renderProblem(config, hass) ?? this.renderCameras(config, hass)}
        </ha-card>`;
    }

    /** What keeps the card from showing anything: no views chosen, or none of them a road camera's. */
    private renderProblem(config: RoadCamerasCardConfig, hass: HomeAssistant): TemplateResult | undefined {
        const ids = viewsOf(config.entities).map(({ entity }) => entity);
        if (!ids.length) {
            return problem("setup", this.text("choose_cameras"));
        }
        const wrong = ids.map((view) => this.noPicture(hass, view));
        return wrong.every(isWrong) ? problem("missing", this.text(wrong[0]!), { ids }) : undefined;
    }

    private renderHeader(config: RoadCamerasCardConfig): TemplateResult | typeof nothing {
        const title = config.title?.trim() ?? this.text("title");
        const icon = iconOf(config);
        if (!title && !icon) {
            return nothing;
        }
        return html`<div class="look-header">
            ${icon ? html`<span class="look-disc"><ha-icon icon=${icon}></ha-icon></span>` : nothing}
            <span class="look-title" title=${title}>${title}</span>
        </div>`;
    }

    private renderCameras(config: RoadCamerasCardConfig, hass: HomeAssistant): TemplateResult {
        const view = this.big;
        if (!view) {
            return html`<div class="grid">${viewsOf(config.entities).map(({ entity }) => this.renderTile(hass, entity))}</div>
                ${this.renderCompactTimeline(hass)}`;
        }
        const others = viewsBeside(hass, view);
        return html`${this.renderEnlarged(config, hass, view)}
        ${
            others.length > 1
                ? html`<div class="views look-pills look-side-scroll" role="group" aria-label=${this.text("views")}>
                      ${others.map(
                          (other) =>
                              html`<button
                                  class="look-pill ${other === view ? "on" : ""}"
                                  aria-pressed=${other === view ? "true" : "false"}
                                  @click=${() => this.enlarge(other)}
                              >
                                  ${nameOf(hass, other, "entity") || wholeName(hass, other)}
                              </button>`,
                      )}
                  </div>`
                : nothing
        }
        ${hasFullTimeline(config) ? this.renderFullTimeline(hass) : this.renderCompactTimeline(hass)}`;
    }

    private renderTile(hass: HomeAssistant, view: string): TemplateResult {
        const without = this.noPicture(hass, view);
        const inner = html`${this.renderPicture(view, without)}${this.renderPlate(hass, view, this.viewName(hass, view), without)}`;
        return isWrong(without)
            ? html`<div class="picture">${inner}</div>`
            : html`<button class="picture" title=${wholeName(hass, view)} data-view=${view} @click=${() => this.enlarge(view)}>
                  ${inner}
              </button>`;
    }

    private renderEnlarged(config: RoadCamerasCardConfig, hass: HomeAssistant, view: string): TemplateResult {
        const without = this.noPicture(hass, view);
        const alone = viewsOf(config.entities).length === 1;
        const image = this.pictures.shown(view);
        const shape = image?.naturalHeight ? image.naturalWidth / image.naturalHeight / (16 / 9) : 1;
        // The pills tell the view, so the plate has the camera, not the name the configuration gives the view for the grid. A
        // card of one view has no grid, so there it is used.
        const own = alone
            ? viewsOf(config.entities)
                  .find(({ entity }) => entity === view)
                  ?.name?.trim()
            : undefined;
        const name = own || nameOf(hass, view, "device");
        return html`<div class="picture enlarged ${Math.abs(shape - 1) > NEAR_SHAPE ? "whole" : ""}">
            ${this.renderPicture(view, without)}${this.renderPlate(hass, view, name, without)}
            ${
                alone
                    ? nothing
                    : html`<button class="cover" tabindex="-1" aria-hidden="true" title=${name} @click=${this.shrink}></button>
                          <button class="round corner" aria-label=${this.text("all")} title=${this.text("all")} @click=${this.shrink}>
                              <ha-icon icon="mdi:view-grid-outline"></ha-icon>
                          </button>`
            }
        </div>`;
    }

    private renderPicture(view: string, without: NoPicture | undefined): TemplateResult {
        if (!without) {
            return html`${this.pictures.shown(view) ?? nothing}`;
        }
        return html`<div class="none look-message look-middle">
            <ha-icon icon=${ICONS[without]}></ha-icon>
            <span class="look-message-text">${this.text(without)}${isWrong(without) ? idsInfo([view]) : nothing}</span>
        </div>`;
    }

    private renderPlate(hass: HomeAssistant, view: string, name: string, without?: NoPicture): TemplateResult | typeof nothing {
        if (!name) {
            return nothing;
        }
        const time = without ? undefined : newestTime(hass, view);
        const age = time === undefined ? 0 : this.now - time;
        return html`<span class="plate"
            ><span class="name" title=${name}>${name}</span>${
                this.at === null && age > OLD
                    ? html`<span class="old">${this.text("hours_ago", { hours: Math.round(age / 3600) })}</span>`
                    : nothing
            }</span
        >`;
    }

    private renderCompactTimeline(hass: HomeAssistant): TemplateResult {
        return html`<div class="line compact">
            ${this.renderPlay()}${this.renderTime(hass)}${this.renderRail(hass)}${this.renderNow()}
        </div>`;
    }

    private renderFullTimeline(hass: HomeAssistant): TemplateResult {
        const { end } = this;
        const light = lightOf(this.daylight(hass), end - DAY, end);
        return html`<div class="full">
            <div class="line">
                ${this.renderPlay()}${this.renderTime(hass)}
                <span class="ago" title=${this.ago()}>${this.ago()}</span>
                ${this.renderNow()}
            </div>
            ${this.renderRail(hass)}
            <div class="axis ${this.historyFailed(hass) ? "without" : ""}">
                <span>${this.clock(end - DAY)}</span>
                ${
                    light
                        ? html`<span class="light" style="--at: ${this.place((light.from + light.to) / 2)}">
                              <ha-icon icon=${light.kind === "day" ? "mdi:white-balance-sunny" : "mdi:weather-night"}></ha-icon
                              >${this.clock(light.from)}–${this.clock(light.to)}
                          </span>`
                        : nothing
                }
                <span>${this.clock(end)}</span>
            </div>
        </div>`;
    }

    private renderPlay(): TemplateResult {
        const label = this.text(this.playing ? "pause" : "play");
        return html`<button class="round" aria-label=${label} title=${label} @click=${() => (this.playing ? this.pause() : this.play())}>
            <ha-icon icon=${this.playing ? "mdi:pause" : "mdi:play"}></ha-icon>
        </button>`;
    }

    private renderNow(): TemplateResult {
        const live = this.at === null;
        return html`<button class="look-pill now ${live ? "on" : ""}" aria-pressed=${live ? "true" : "false"} @click=${this.goLive}>
            ${this.text("now")}
        </button>`;
    }

    /** The time looked at. For the newest pictures it is the enlarged one's own, or the newest one's in the grid. */
    private renderTime(hass: HomeAssistant): TemplateResult {
        const time = this.at ?? (this.big ? newestTime(hass, this.big) : undefined) ?? this.end;
        const room = this.clockFormat().resolvedOptions().hour12 ? "7.3ch" : "4.5ch";
        return html`<span class="time" style="min-width: ${room}">${this.clock(time)}</span>`;
    }

    private renderRail(hass: HomeAssistant): TemplateResult {
        if (this.historyFailed(hass)) {
            return html`<div class="rail-failed look-message" title=${this.text("no_history")}>
                <ha-icon icon=${ICONS.no_picture}></ha-icon><span>${this.text("no_history")}</span>
            </div>`;
        }
        const { end } = this;
        const time = this.at ?? end;
        return html`<div class="track" @pointerdown=${this.grab}>
            <div class="rail"></div>
            ${this.daylight(hass).map(([from, to]) => html`<div class="day" style="left: ${this.place(from)}; right: calc(100% - ${this.place(to)})"></div>`)}
            <span
                class="knob"
                role="slider"
                tabindex="0"
                aria-label=${this.text("time")}
                aria-valuemin=${end - DAY}
                aria-valuemax=${end}
                aria-valuenow=${time}
                aria-valuetext=${`${this.clock(time)}, ${this.ago()}`}
                style="left: ${this.place(time)}"
                @keydown=${this.moveByKey}
            ></span>
        </div>`;
    }

    /* ---- What is shown ---- */

    /** The view drawn large: the one tapped, or the only one the card has. */
    private get big(): string | undefined {
        const views = viewsOf(this.config?.entities);
        return this.enlarged ?? (views.length === 1 ? views[0].entity : undefined);
    }

    private visible(): string[] {
        return this.big ? [this.big] : viewsOf(this.config?.entities).map(({ entity }) => entity);
    }

    /** The views a change of which can change the card. */
    private known(): string[] {
        const beside = this.hass && this.big ? viewsBeside(this.hass, this.big) : [];
        return [...viewsOf(this.config?.entities).map(({ entity }) => entity), ...beside];
    }

    /** The timeline's end, the newest picture there is. */
    private get end(): number {
        const times = this.hass ? this.known().map((view) => newestTime(this.hass!, view) ?? 0) : [];
        return Math.max(0, ...times) || Math.floor(this.now / 60) * 60;
    }

    private viewName(hass: HomeAssistant, view: string): string {
        const views = viewsOf(this.config?.entities);
        const shown = views.map(({ entity }) => entity);
        return views.find(({ entity }) => entity === view)?.name?.trim() || shortName(hass, view, shown);
    }

    private noPicture(hass: HomeAssistant, view: string): NoPicture | undefined {
        const entry = hass.entities?.[view];
        if (!entry && !hass.states[view]) {
            return "not_found";
        }
        if (entry?.platform !== PLATFORM || !view.startsWith("image.")) {
            return "not_camera";
        }
        if (this.at === null) {
            return newestTime(hass, view) === undefined ? "no_new" : this.pictures.failed(view) ? "no_picture" : undefined;
        }
        const history = this.historyOf(hass, view);
        const camera = cameraOf(hass, view);
        const waiting = !history && camera !== undefined && !this.failed.has(camera);
        return waiting || (history && pictureAt(history, this.at) && !this.pictures.failed(view)) ? undefined : "no_picture";
    }

    private wantPicture(hass: HomeAssistant, view: string): void {
        const entity = hass.states[view];
        if (this.at === null) {
            const address = entity?.attributes.entity_picture;
            if (typeof address === "string" && newestTime(hass, view) !== undefined) {
                const url = `${address}${address.includes("?") ? "&" : "?"}state=${encodeURIComponent(entity!.state)}`;
                this.pictures.want(view, { key: entity!.state, url: hass.hassUrl?.(url) ?? url });
            }
            return;
        }
        const picture = pictureAt(this.historyOf(hass, view) ?? [], this.at);
        if (picture) {
            const whole = view === this.big && this.still && !this.playing;
            // Digitraffic gives any of its pictures small, 384 x 216, when asked so.
            const url = whole ? picture[1] : `${picture[1]}&thumbnail=true`;
            this.pictures.want(view, { key: url, url });
        }
    }

    private pictureLoaded(): void {
        this.requestUpdate();
        this.stepOn();
    }

    /* ---- The history ---- */

    private historyOf(hass: HomeAssistant, view: string): Picture[] | undefined {
        const history = this.histories.get(cameraOf(hass, view) ?? "");
        return history && (history.pictures[view] ?? []);
    }

    /** Whether none of the cameras shown has a history, and at least one's couldn't be read. */
    private historyFailed(hass: HomeAssistant): boolean {
        const cameras = this.visible().map((view) => cameraOf(hass, view) ?? "");
        return cameras.some((camera) => this.failed.has(camera)) && !cameras.some((camera) => this.histories.has(camera));
    }

    /**
     * Reads the history of each camera shown, unless the one there is has its newest picture already. One that failed is
     * asked again only after a new picture or when `again`, as a drag of the timeline comes here on every move.
     */
    private async askHistory(again = false): Promise<void> {
        const { hass } = this;
        if (!hass?.callWS) {
            return;
        }
        const views = new Map(this.visible().map((view) => [cameraOf(hass, view), view]));
        await Promise.all(
            [...views].map(async ([camera, view]) => {
                if (!camera || hass.entities?.[view]?.platform !== PLATFORM || this.asking.has(camera)) {
                    return;
                }
                const newest = Math.max(0, ...viewsBeside(hass, view).map((beside) => newestTime(hass, beside) ?? 0));
                if (this.histories.get(camera)?.newest === newest || (!again && this.failed.get(camera) === newest)) {
                    return;
                }
                this.asking.add(camera);
                this.failed.delete(camera);
                try {
                    const { pictures } = await hass.callWS!<{ pictures: Record<string, Picture[]> }>({
                        type: `${PLATFORM}/camera_history`,
                        entity_id: view,
                    });
                    this.histories.set(camera, { newest, pictures });
                } catch (error) {
                    console.warn("road-cameras-card: the earlier pictures couldn't be read:", error);
                    // A history read earlier stays in use.
                    this.failed.set(camera, newest);
                } finally {
                    this.asking.delete(camera);
                }
                this.requestUpdate();
                this.stepOn();
            }),
        );
        if (this.hass && this.at !== null && this.historyFailed(this.hass)) {
            this.goLive();
        }
    }

    /* ---- The timeline ---- */

    private moveTo(time: number): void {
        this.at = stepAt(time, this.end);
        this.still = false;
        clearTimeout(this.stillTimer);
        this.waitIdle();
        if (this.at === null) {
            this.pause();
            this.still = true;
            return;
        }
        this.stillTimer = setTimeout(() => (this.still = true), STILL_MS);
    }

    /** Goes back to the newest pictures once the card has been left alone in the past. */
    private waitIdle(): void {
        clearTimeout(this.idleTimer);
        if (this.at !== null) {
            this.idleTimer = setTimeout(this.goLive, IDLE_MS);
        }
    }

    /** A time chosen by hand, which stops the playing. */
    private seek(time: number): void {
        const looksBack = this.at === null;
        this.pause();
        this.moveTo(time);
        void this.askHistory(looksBack);
    }

    private play(): void {
        this.playing = true;
        this.moveTo(this.at ?? this.end - DAY);
        void this.askHistory(true);
        this.waitStep();
    }

    private waitStep(): void {
        clearTimeout(this.player);
        this.stepDue = false;
        this.player = setTimeout(() => {
            this.stepDue = true;
            this.stepOn();
        }, PLAY_MS);
    }

    /** Takes the next step once the last one has been shown long enough and its pictures have arrived. */
    private stepOn(): void {
        if (!this.playing || !this.stepDue || !this.hass || this.at === null) {
            return;
        }
        const waiting = this.visible().some((view) => {
            const camera = cameraOf(this.hass!, view);
            return !this.pictures.settled(view) || (camera !== undefined && this.asking.has(camera) && !this.histories.has(camera));
        });
        if (waiting) {
            return;
        }
        this.moveTo(this.at + STEP);
        if (this.playing) {
            this.waitStep();
        }
    }

    private pause(): void {
        clearTimeout(this.player);
        this.playing = false;
    }

    private readonly goLive = (): void => {
        this.pause();
        clearTimeout(this.stillTimer);
        clearTimeout(this.idleTimer);
        this.still = true;
        this.at = null;
    };

    private readonly grab = (event: PointerEvent): void => {
        if (event.button !== 0) {
            return;
        }
        const track = event.currentTarget as HTMLElement;
        const { pointerId, clientX: from } = event;
        const to = (x: number) => {
            const box = track.getBoundingClientRect();
            this.seek(this.end - DAY + Math.min(Math.max((x - box.left) / box.width, 0), 1) * DAY);
        };
        let moving = event.pointerType !== "touch";
        const move = (moved: PointerEvent) => {
            moving ||= Math.abs(moved.clientX - from) >= TOUCH_SLACK_PX;
            if (moving) {
                to(moved.clientX);
            }
        };
        // A touch lifted where it landed is a tap. One that turned into a scroll is cancelled and never gets here.
        const lift = (lifted: PointerEvent) => to(lifted.clientX);
        track.setPointerCapture(pointerId);
        track.addEventListener("pointermove", move);
        track.addEventListener("pointerup", lift);
        track.addEventListener(
            "lostpointercapture",
            () => {
                track.removeEventListener("pointermove", move);
                track.removeEventListener("pointerup", lift);
            },
            { once: true },
        );
        if (moving) {
            to(from);
        }
    };

    private readonly moveByKey = (event: KeyboardEvent): void => {
        const { end } = this;
        const time = this.at ?? end;
        const targets: Record<string, number> = {
            ArrowLeft: time - STEP,
            ArrowDown: time - STEP,
            ArrowRight: time + STEP,
            ArrowUp: time + STEP,
            PageDown: time - 6 * STEP,
            PageUp: time + 6 * STEP,
            Home: end - DAY,
            End: end,
        };
        const target = targets[event.key];
        if (target !== undefined) {
            event.preventDefault();
            this.seek(target);
        }
    };

    /* ---- Enlarging ---- */

    private enlarge(view: string): void {
        const opened = !this.big;
        this.enlarged = view;
        this.waitIdle();
        void this.askHistory(true);
        // The button pressed is gone, so the focus goes to the one that leads back.
        if (opened) {
            this.opened = view;
            void this.focusOn(".corner");
        }
    }

    private readonly shrink = (): void => {
        this.enlarged = undefined;
        this.waitIdle();
        // The grid's other cameras may not have been asked for their history while one was enlarged.
        if (this.at !== null) {
            void this.askHistory();
        }
        void this.focusOn(`[data-view="${this.opened}"]`);
    };

    private async focusOn(selector: string): Promise<void> {
        await this.updateComplete;
        this.renderRoot.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
    }

    private readonly keyPressed = (event: KeyboardEvent): void => {
        if (event.key === "Escape" && this.enlarged && viewsOf(this.config?.entities).length > 1) {
            event.stopPropagation();
            this.shrink();
        }
    };

    /* ---- Texts ---- */

    /** Where a time is on the timeline. */
    private place(time: number): string {
        return `${(((time - this.end + DAY) / DAY) * 100).toFixed(3)}%`;
    }

    private daylight(hass: HomeAssistant): Array<[number, number]> {
        const { latitude, longitude } = hass.config ?? {};
        if (latitude === undefined || longitude === undefined) {
            return [];
        }
        const { end } = this;
        const key = [end, latitude, longitude].join();
        if (this.lit?.key !== key) {
            this.lit = { key, stretches: daylight(end - DAY, end, latitude, longitude) };
        }
        return this.lit.stretches;
    }
    private lit?: { key: string; stretches: Array<[number, number]> };

    private ago(): string {
        if (this.at === null) {
            const time = this.hass && this.big ? newestTime(this.hass, this.big) : undefined;
            return this.text(this.big && time === undefined ? "no_new" : "newest");
        }
        const all = Math.max(0, Math.round((this.now - this.at) / 60));
        const [hours, minutes] = [Math.floor(all / 60), all % 60];
        return this.text(hours ? (minutes ? "hours_minutes_ago" : "hours_ago") : "minutes_ago", { hours, minutes });
    }

    private clock(time: number): string {
        return this.clockFormat().format(time * 1000);
    }

    /** "system" follows the browser's own locale, as Home Assistant itself does, not the language Home Assistant is in. */
    private clockFormat(): Intl.DateTimeFormat {
        const { locale, config } = this.hass ?? {};
        const chosen = locale?.time_format;
        // "server" is Home Assistant's own time zone, anything else the browser's.
        const timeZone = locale?.time_zone === "server" ? config?.time_zone : undefined;
        const language = chosen === "system" ? undefined : this.language();
        const key = [language, chosen, timeZone].join();
        let format = clocks.get(key);
        if (!format) {
            const hour12 = chosen === "12" ? true : chosen === "24" ? false : undefined;
            format = new Intl.DateTimeFormat(language, { hour: "numeric", minute: "2-digit", hour12, timeZone });
            clocks.set(key, format);
        }
        return format;
    }

    private text(key: string, values: Record<string, string | number> = {}): string {
        return translate(this.language(), `cameras.${key}`).replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole));
    }

    private language(): string {
        return this.hass?.locale?.language ?? this.hass?.language ?? browserLanguage();
    }

    public static styles: CSSResultGroup = [
        lookHeader,
        lookPills,
        lookMessage,
        sideScrollStyles,
        css`
            :host {
                display: block;
                height: 100%;
                container-type: inline-size;
                --quiet: var(--secondary-text-color);
                --plate: color-mix(in srgb, var(--card-background-color, #fff) 85%, transparent);
            }

            ha-card {
                box-sizing: border-box;
                display: flex;
                flex-direction: column;
                padding: 16px;
                overflow: hidden;
                color: var(--primary-text-color);
                font-variant-numeric: tabular-nums;
                transition: none;
            }

            @container (max-width: 399px) {
                ha-card {
                    padding: 12px;
                }
            }

            button {
                margin: 0;
                font: inherit;
                cursor: pointer;
            }

            .look-header {
                margin-bottom: 8px;
            }

            /* ---- The pictures ---- */

            .grid {
                flex: 1 1 0;
                min-height: 0;
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                grid-auto-rows: minmax(0, 1fr);
                gap: 8px;
            }

            /* Two views have the whole width each. */
            .grid:has(> :nth-child(2):last-child) {
                grid-template-columns: minmax(0, 1fr);
            }

            .picture {
                position: relative;
                display: block;
                box-sizing: border-box;
                width: 100%;
                min-height: 0;
                padding: 0;
                border: 0;
                border-radius: 8px;
                overflow: hidden;
                text-align: start;
                color: inherit;
                background: color-mix(in srgb, var(--quiet) 12%, transparent);
            }

            /* The road is in the lower part of a picture, so what is cut off is mostly sky. */
            .picture img {
                position: absolute;
                inset: 0;
                width: 100%;
                height: 100%;
                object-fit: cover;
                object-position: 50% 75%;
            }

            .enlarged {
                flex: 0 1 auto;
                aspect-ratio: 16 / 9;
                margin-bottom: 8px;
            }

            .enlarged.whole img {
                object-fit: contain;
                object-position: center;
            }

            .plate {
                position: absolute;
                left: 6px;
                bottom: 6px;
                box-sizing: border-box;
                max-width: calc(100% - 12px);
                display: flex;
                gap: 5px;
                padding: 0 7px;
                border-radius: 9px;
                background: var(--plate);
                font-size: 12px;
                line-height: 18px;
                white-space: nowrap;
            }

            .enlarged .plate {
                left: 10px;
                bottom: 10px;
                max-width: calc(100% - 20px);
                font-size: 13px;
            }

            .name {
                min-width: 0;
                overflow: hidden;
                text-overflow: ellipsis;
            }

            .old {
                flex: none;
                color: var(--warning-color, #ffa600);
            }

            .none {
                position: absolute;
                inset: 0 0 20px;
                padding: 0 8px;
            }

            .cover {
                position: absolute;
                inset: 0;
                padding: 0;
                border: 0;
                background: none;
            }

            .round {
                flex: none;
                display: flex;
                align-items: center;
                justify-content: center;
                width: 32px;
                height: 32px;
                padding: 0;
                border: 0;
                border-radius: 50%;
                line-height: 0;
                color: var(--quiet);
                background: none;
                --mdc-icon-size: 20px;
            }

            .round ha-icon {
                display: flex;
            }

            .corner {
                position: absolute;
                top: 10px;
                right: 10px;
                background: var(--plate);
            }

            /* In the middle of the room between the picture and the timeline. */
            .views {
                flex: none;
                margin-block: auto;
            }

            /* Drawn inside the pill, as the row cuts off what is outside it. */
            .views .look-pill:focus-visible {
                outline-offset: -2px;
            }

            /* ---- The timeline ---- */

            .line {
                display: flex;
                align-items: center;
                gap: 8px;
                /* The play button's icon starts where the pictures do. */
                margin-inline-start: -6px;
            }

            .compact {
                flex: none;
                margin-top: 8px;
                margin-bottom: -4px;
            }

            .full {
                flex: none;
                padding-top: 6px;
            }

            .enlarged + .compact,
            .enlarged + .full {
                margin-top: auto;
            }

            .time {
                flex: none;
                font-size: 16px;
                line-height: 24px;
            }

            .compact .time {
                font-size: 14px;
            }

            .ago {
                flex: 1 1 0;
                min-width: 0;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
                font-size: 12px;
                line-height: 18px;
                color: var(--quiet);
            }

            .now {
                flex: none;
            }

            .track {
                position: relative;
                height: 32px;
                touch-action: pan-y;
                user-select: none;
                -webkit-user-select: none;
                cursor: pointer;
            }

            /* The knob is whole at both ends. */
            .compact .track {
                flex: 1 1 0;
                min-width: 0;
                margin: 0 7px;
            }

            .rail,
            .day {
                position: absolute;
                top: 14px;
                height: 4px;
                border-radius: 2px;
            }

            .rail {
                inset-inline: 0;
                background: color-mix(in srgb, var(--quiet) 24%, transparent);
            }

            .day {
                background: color-mix(in srgb, var(--quiet) 85%, transparent);
            }

            .knob {
                position: absolute;
                top: 9px;
                width: 14px;
                height: 14px;
                margin-left: -7px;
                border-radius: 50%;
                background: var(--primary-color);
                box-shadow: 0 0 3px rgba(0, 0, 0, 0.5);
            }

            .rail-failed {
                height: 32px;
            }

            .rail-failed > span {
                min-width: 0;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
            }

            .compact .rail-failed {
                flex: 1 1 0;
                min-width: 0;
            }

            .axis {
                position: relative;
                display: flex;
                justify-content: space-between;
                height: 18px;
                margin-top: -6px;
                font-size: 10.5px;
                line-height: 18px;
                color: var(--quiet);
                --mdc-icon-size: 12px;
            }

            .axis.without {
                visibility: hidden;
            }

            /* Kept clear of the times at the axis's ends. */
            .light {
                position: absolute;
                left: clamp(80px, var(--at), calc(100% - 80px));
                transform: translateX(-50%);
                display: flex;
                align-items: center;
                gap: 3px;
                white-space: nowrap;
            }

            .light ha-icon {
                display: flex;
            }

            button.picture:focus-visible {
                outline: 2px solid var(--primary-color);
                outline-offset: 1px;
            }

            /* As wide as the card. */
            .grid > :nth-child(1):nth-last-child(2):focus-visible,
            .grid > :nth-child(2):last-child:focus-visible {
                outline-offset: -2px;
            }

            .round:focus-visible,
            .knob:focus-visible {
                outline: 2px solid var(--primary-color);
                outline-offset: 1px;
            }

            @media (hover: hover) {
                button.picture:hover::after {
                    content: "";
                    position: absolute;
                    inset: 0;
                    border-radius: 8px;
                    box-shadow: inset 0 0 0 2px var(--quiet);
                }

                .track:hover .rail {
                    background: color-mix(in srgb, var(--quiet) 40%, transparent);
                }

                .round:hover {
                    color: var(--primary-text-color);
                    background: color-mix(in srgb, var(--quiet) 12%, transparent);
                }

                .corner:hover,
                .cover:hover + .corner {
                    color: var(--primary-text-color);
                    background: color-mix(in srgb, var(--quiet) 12%, var(--card-background-color, #fff));
                }
            }
        `,
    ];
}

interface CardRegistration {
    type: string;
    name: string;
    description: string;
    documentationURL: string;
    preview: boolean;
}

if (!customElements.get("road-cameras-card")) {
    console.info(
        `%c  ROAD-CAMERAS-CARD \n%c  ${CARD_VERSION}    `,
        "color: orange; font-weight: bold; background: black",
        "color: white; font-weight: bold; background: dimgray",
    );

    const registry = window as unknown as { customCards?: CardRegistration[] };
    registry.customCards = registry.customCards ?? [];
    registry.customCards.push({
        type: "road-cameras-card",
        name: translate(browserLanguage(), "cameras.name"),
        description: translate(browserLanguage(), "cameras.description"),
        documentationURL: "https://github.com/jesmak/digitraffic_live#road-cameras-card",
        preview: true,
    });
    customElements.define("road-cameras-card", RoadCamerasCard);
}

declare global {
    interface HTMLElementTagNameMap {
        "road-cameras-card": RoadCamerasCard;
    }
}
