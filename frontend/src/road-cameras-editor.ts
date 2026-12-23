/** The road cameras card's visual editor, in the order the card is read: the title, the icon and the cameras' views. */
import { LitElement, html, nothing } from "lit";
import type { TemplateResult } from "lit";
import { property, state } from "lit/decorators.js";

import { CAMERAS_ICON, viewsOf } from "./cameras";
import type { RoadCamerasCardConfig, ViewConfig } from "./cameras";
import { PLATFORM } from "./const";
import { Typing, editorHelperStyle, helperOf, typedOnly } from "./editor-parts";
import type { HomeAssistant } from "./hass";
import { browserLanguage, translate } from "./localize/localize";

type FormData = Record<string, unknown>;

export class RoadCamerasCardEditor extends LitElement {
    @property({ attribute: false }) public hass?: HomeAssistant;
    @state() private config: RoadCamerasCardConfig = { type: "custom:road-cameras-card", entities: [] };
    private readonly typing = new Typing(this, () => this.send());

    public setConfig(config: RoadCamerasCardConfig): void {
        this.config = { ...config };
    }

    protected render(): TemplateResult | typeof nothing {
        if (!this.hass) {
            return nothing;
        }
        const text = (key: string) => this.text(key);
        // Home Assistant's list of objects shows no helper text, so the cameras' one is drawn here, under the list.
        return html`<ha-form
                .hass=${this.hass}
                .data=${{ icon: CAMERAS_ICON, ...this.config, entities: viewsOf(this.config.entities) }}
                .schema=${this.schema()}
                .computeLabel=${(entry: { name: string }) => text(`editor.${entry.name}`)}
                .computeHelper=${(entry: { name: string }) => (entry.name === "entities" ? undefined : helperOf(text, entry.name, text("title")))}
                @value-changed=${this.valueChanged}
            ></ha-form>
            <p class="editor-helper">${text("editor.entities_helper")}</p>`;
    }

    static styles = editorHelperStyle;

    private schema(): object[] {
        return [
            { name: "title", selector: { text: {} } },
            { name: "icon", selector: { icon: {} } },
            {
                name: "entities",
                required: true,
                selector: {
                    object: {
                        multiple: true,
                        label_field: "entity",
                        description_field: "name",
                        fields: {
                            entity: {
                                label: this.text("editor.entity"),
                                required: true,
                                selector: { entity: { filter: { integration: PLATFORM, domain: "image" } } },
                            },
                            // A field inside the object selector takes its helper from here, as ha-form's computeHelper doesn't reach it.
                            name: { label: this.text("editor.name"), description: this.text("editor.name_helper"), selector: { text: {} } },
                        },
                    },
                },
            },
        ];
    }

    private valueChanged(event: CustomEvent<{ value: FormData }>): void {
        event.stopPropagation();
        const { value } = event.detail;
        // The form's values with the configuration's keys in their order, so the YAML doesn't reshuffle at every change.
        const order = [...Object.keys(this.config).filter((key) => key in value), ...Object.keys(value)];
        const config = Object.fromEntries(order.map((key) => [key, value[key]])) as RoadCamerasCardConfig;
        // A view with nothing but its entity is written as the plain entity id, so the configuration stays short.
        config.entities = viewsOf(value.entities as ViewConfig[]).map(({ entity, name }) => (name ? { entity, name } : entity));
        // An emptied icon is none, as one left out is the default.
        config.icon ??= "";
        if (config.icon === CAMERAS_ICON) {
            delete config.icon;
        }
        // An empty title brings the default back, as a space is the way to have none.
        if (!config.title) {
            delete config.title;
        }
        const waits = typedOnly(config, this.config, ["title"]);
        this.config = config;
        this.typing.changed(waits);
    }

    private send(): void {
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: this.config }, bubbles: true, composed: true }));
    }

    private text(key: string): string {
        const own = `cameras.${key}`;
        const text = translate(this.hass?.locale?.language ?? this.hass?.language ?? browserLanguage(), own);
        // A text there is none of comes back as its key, which is how helperOf knows a field without a helper.
        return text === own ? key : text;
    }
}

if (!customElements.get("road-cameras-card-editor")) {
    customElements.define("road-cameras-card-editor", RoadCamerasCardEditor);
}

declare global {
    interface HTMLElementTagNameMap {
        "road-cameras-card-editor": RoadCamerasCardEditor;
    }
}
