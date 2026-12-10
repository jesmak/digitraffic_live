import { css } from "lit";

/** The card's own styles, after the shared header, scroller, line and fades. */
export const cardStyles = css`
    :host {
        --road-very-slippery: var(--road-conditions-very-slippery-color, var(--error-color, #db4437));
        --road-slippery: var(--road-conditions-slippery-color, #f4511e);
        --road-fair-winter: var(--road-conditions-fair-winter-color, #fb8c00);
        --road-good-winter: var(--road-conditions-good-winter-color, #ffb300);
        --road-fair: var(--road-conditions-fair-color, #9ccc65);
        --road-good: var(--road-conditions-good-color, var(--success-color, #43a047));
    }

    ha-card {
        /* ha-card's own transition covers every property, so a change in the rows filled would animate. */
        transition: none;
        box-sizing: border-box;
        font-variant-numeric: tabular-nums;
    }

    ha-card.full,
    ha-card.station {
        display: flex;
        flex-direction: column;
        padding: 16px;
        overflow: hidden;
    }

    ha-card.narrow {
        padding: 12px;
        --look-pad: 12px;
    }

    button {
        margin: 0;
        padding: 0;
        border: 0;
        background: none;
        font: inherit;
        color: inherit;
        text-align: start;
        cursor: pointer;
    }

    .message {
        font-size: 13px;
        line-height: 18px;
        color: var(--secondary-text-color);
        overflow-wrap: anywhere;
    }

    .grip-very_slippery {
        color: var(--road-very-slippery);
    }
    .grip-slippery {
        color: var(--road-slippery);
    }
    .grip-fair_winter {
        color: var(--road-fair-winter);
    }
    .grip-good_winter {
        color: var(--road-good-winter);
    }
    .grip-fair {
        color: var(--road-fair);
    }
    .grip-good {
        color: var(--road-good);
    }

    .icon {
        flex: none;
        width: 16px;
        height: 16px;
        --mdc-icon-size: 16px;
        color: var(--state-icon-color, var(--secondary-text-color));
    }

    /* A flex box, as Home Assistant's icon inside it is inline and would sit low in its line. */
    ha-icon.icon {
        display: flex;
    }

    /* Weather Icons leave a wide margin inside their canvas, so they are drawn larger to match. */
    svg.icon {
        width: 21px;
        height: 21px;
        margin: -2.5px;
        fill: currentColor;
    }

    /* A road weather warning, and freezing or heavy precipitation, matter at a glance. */
    .notable,
    .notable .icon {
        color: var(--warning-color, #ffa600);
    }

    /* The scale is six parts, faint in the colours of their conditions, lit up to the one the road is in. */
    .scale {
        display: grid;
        grid-template-columns: repeat(6, minmax(0, 1fr));
    }

    .scale.small {
        flex: none;
        width: 72px;
        gap: 2px;
    }

    .scale.small .part {
        height: 4px;
    }

    .scale.large {
        gap: 3px;
    }

    .scale.large .part {
        height: 8px;
    }

    .scale.large .part:first-child {
        border-start-start-radius: 4px;
        border-end-start-radius: 4px;
    }

    .scale.large .part:last-child {
        border-start-end-radius: 4px;
        border-end-end-radius: 4px;
    }

    .part {
        background: currentColor;
        opacity: 0.25;
        transition:
            opacity 0.6s ease-out,
            color 0.6s ease-out;
    }

    .part.lit {
        opacity: 1;
    }

    /* ---- The list ---- */

    /* It reaches 6 px into the card's padding at its start too, and pads its rows back, so a lit row's rounded start
       isn't clipped. */
    .list {
        flex: 1 1 auto;
        min-height: 0;
        margin-top: 8px;
        margin-inline-start: -6px;
        padding-inline-start: 6px;
    }

    .list.headless {
        margin-top: 0;
    }

    /* Following its content, the list scrolls past list_rows. Held, it has what the card leaves it. */
    ha-card.follows .list {
        max-height: var(--road-list);
    }

    /* At 12 px of padding the bar would meet a lit row's end, so everything ends 2 px earlier, as on departures-card. */
    ha-card.narrow .list {
        padding-inline-end: 6px;
    }

    ha-card.narrow.full .look-header {
        margin-inline-end: 2px;
    }

    /* The bar starts and ends where the rows' texts do, 10 px inside the first and last rows. */
    .list::-webkit-scrollbar-track {
        margin-block: 10px;
    }

    /* The rows give way down to 76 px before the list scrolls or the card takes another row, and take up to 88 px where
       the list has the room. */
    .list {
        display: flex;
        flex-direction: column;
    }

    /* 76 to 88 px with three lines of 20 px, 2 px apart, and 22 px less for each line the config leaves out, as
       --road-row says. Its rule is drawn inside it. */
    .row {
        position: relative;
        z-index: 0;
        box-sizing: border-box;
        display: flex;
        flex: 1 1 calc(var(--road-row, 76px) + 12px);
        flex-direction: column;
        justify-content: center;
        gap: 2px;
        width: 100%;
        min-height: var(--road-row, 76px);
        max-height: calc(var(--road-row, 76px) + 12px);
    }

    .list.measuring > .row {
        flex: none;
        height: var(--road-row, 76px);
    }

    .row + .row {
        box-shadow: inset 0 1px var(--divider-color);
    }

    /* The lit area: 4 px past the row's content at both ends and 2 px off the rules above and under it. */
    .row::after {
        content: "";
        position: absolute;
        inset: 2px -4px;
        z-index: -1;
        border-radius: 8px;
    }

    .row:focus-visible {
        outline: none;
    }

    .row:focus-visible::after {
        outline: 2px solid var(--primary-color);
    }

    .ln {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
        height: 20px;
        font-size: 13px;
        line-height: 20px;
        color: var(--secondary-text-color);
    }

    .ln.first {
        font-size: 14px;
        color: var(--primary-text-color);
    }

    .row-name,
    .row-message {
        flex: 1 1 auto;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    /* The grade gives way to the name only past half of the row. */
    .row-grade {
        flex: 0 1 auto;
        max-width: 60%;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .grip {
        color: var(--secondary-text-color);
        white-space: nowrap;
    }

    .row-grade .grip {
        margin-inline-start: 4px;
        font-size: 12px;
    }

    /* A line of values: those that fit whole, then one cut short while enough of it shows, as fit() measures. */
    .vals {
        flex: 1 1 auto;
        display: flex;
        gap: 10px;
        min-width: 0;
        overflow: hidden;
        white-space: nowrap;
    }

    .val {
        flex: none;
        display: inline-flex;
        align-items: center;
        gap: 3px;
    }

    .val.cut {
        display: block;
        flex: 0 1 auto;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .val.cut .icon {
        display: inline-flex;
        vertical-align: -3px;
        margin-inline-end: 3px;
    }

    .val.gone {
        display: none;
    }

    /* ---- One station ---- */

    /*
     * Four rows, 248 px, with the grade and two lines of tiles: the border's 2 and the padding's 32, the header's 32, the
     * grade's 28 and its scale's 8 from 12 px under the header, and the tiles from 10 px under the scale, two lines of
     * 58 px with 8 between. The tiles take whatever the card has left, so a line less of them, no grade, or the narrow
     * card's 12 px padding leaves no gap.
     */
    ha-card.station .look-header {
        flex: none;
    }

    ha-card.station > .message {
        margin-top: 12px;
    }

    .gauge {
        flex: none;
        margin-top: 12px;
    }

    .grade {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        gap: 12px;
        width: 100%;
        height: 28px;
        border-radius: 4px;
    }

    .grade .grade-word {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 20px;
        line-height: 28px;
        font-weight: 500;
    }

    .grade .grip {
        font-size: 14px;
        color: var(--primary-text-color);
    }

    .grade:focus-visible {
        outline: 2px solid var(--primary-color);
        outline-offset: 1px;
    }

    /* Six columns, so three tiles to a line take two each, two or four take three, and five put their last two wider. */
    .tiles {
        flex: 1 1 auto;
        display: grid;
        grid-template-columns: repeat(6, minmax(0, 1fr));
        grid-auto-rows: 1fr;
        gap: 8px;
        margin-top: 10px;
    }

    .tiles > .tile {
        grid-column: span 2;
        height: auto;
        min-height: 0;
        justify-content: center;
    }

    .tiles.count-1 > .tile {
        grid-column: span 6;
    }

    .tiles.count-2 > .tile,
    .tiles.count-4 > .tile,
    .tiles.count-5 > .tile:nth-child(n + 4) {
        grid-column: span 3;
    }

    /* Without the grade the card is a row lower, and its tiles 50 to 57 px: less padding, and a 24 px value. */
    ha-card.compact .tiles {
        margin-top: 4px;
    }

    ha-card.compact .tile {
        padding-block: 5px;
    }

    ha-card.compact .tile-value {
        height: 24px;
        line-height: 24px;
    }

    ha-card.compact .wind > .two,
    ha-card.compact .tile-value.text.split {
        font-size: 11px;
        line-height: 12px;
    }

    ha-card.compact .tile.bare .tile-value.text {
        height: 36px;
    }

    /* A tile, as on climate-overview-card: its name over its value, 58 px whatever the value does. */
    .tile {
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        min-width: 0;
        height: 58px;
        padding: 8px 10px;
        border-radius: 12px;
        background: color-mix(in srgb, var(--secondary-text-color) 6%, transparent);
    }

    button.tile:focus-visible {
        outline: 2px solid var(--primary-color);
        outline-offset: 1px;
    }

    .tile-name {
        display: flex;
        align-items: center;
        gap: 4px;
        min-width: 0;
        height: 16px;
        font-size: 12px;
        line-height: 16px;
        color: var(--secondary-text-color);
    }

    .tile-name > span {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .tile-name .icon {
        width: 14px;
        height: 14px;
        --mdc-icon-size: 14px;
    }

    .tile-name svg.icon {
        width: 18px;
        height: 18px;
        margin: -2px;
    }

    .tile-value {
        position: relative;
        display: block;
        min-width: 0;
        height: 26px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 18px;
        line-height: 26px;
    }

    .tile.none .tile-value {
        color: var(--secondary-text-color);
    }

    /* The wind on one line, or with its gusts on a second, smaller, where one doesn't fit, as fit() measures. Both lie in
       one cell, so the one line is measured whichever is shown. */
    .tile-value.wind {
        display: grid;
    }

    .wind > .one,
    .wind > .two {
        grid-area: 1 / 1;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .wind > .two {
        display: flex;
        flex-direction: column;
        font-size: 12px;
        line-height: 13px;
        visibility: hidden;
    }

    .wind.split > .one {
        visibility: hidden;
    }

    .wind.split > .two {
        visibility: visible;
    }

    .gusts {
        display: flex;
        align-items: center;
        gap: 3px;
    }

    .gusts .icon {
        width: 12px;
        height: 12px;
        --mdc-icon-size: 12px;
    }

    /* The road surface and precipitation on two lines, smaller, where one doesn't fit, and on three without the tile's
       name where two don't, its icon then before its first line. */
    .tile-value.text.split {
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        white-space: normal;
        font-size: 12px;
        line-height: 13px;
    }

    .tile.bare .tile-name {
        display: none;
    }

    .tile.bare .tile-value.text {
        height: 42px;
        -webkit-line-clamp: 3;
    }

    .text-icon {
        display: none;
    }

    .tile.bare .text-icon {
        display: block;
        float: left;
        height: 13px;
        margin-inline-end: 4px;
    }

    .text-icon .icon {
        width: 14px;
        height: 14px;
        --mdc-icon-size: 14px;
    }

    /* The text wrapped at the split size, unseen, for fit() to count its lines. */
    .text .measure {
        position: absolute;
        inset: 0 0 auto;
        visibility: hidden;
        white-space: normal;
        font-size: 12px;
        line-height: 13px;
    }

    /* A pill that opens its sensor, measured as one that opens a popup: the warning's tint and icon, the text readable. */
    .pill.warn {
        flex: none;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        box-sizing: border-box;
        padding: 3px 10px 3px 8px;
        border: 1px solid transparent;
        border-radius: 999px;
        font-size: 12px;
        line-height: 18px;
        white-space: nowrap;
        color: var(--primary-text-color);
        background: color-mix(in srgb, var(--warning-color, #ffa600) 15%, transparent);
        --mdc-icon-size: 16px;
    }

    .pill.warn ha-icon {
        display: flex;
        color: var(--warning-color, #ffa600);
    }

    .pill.warn:focus-visible {
        outline: 2px solid var(--primary-color);
        outline-offset: 1px;
    }

    /* ---- The line ---- */

    /* Not clipped, as its popup opens under it or over it. Its texts cut themselves short. */
    ha-card.line {
        position: relative;
        height: 56px;
        overflow: visible;
    }

    .look-disc ha-icon {
        display: flex;
    }

    .look-line-main {
        flex: 0 1 auto;
    }

    /* The rest, which opens the popup, keeps its own width up to 60 % of the line, and the name has what it leaves: the
       grade is what the line is for, so it isn't the shared line's first claim of the name. */
    .line-tip-target {
        flex: 0 0 auto;
        max-width: 60%;
        min-width: 0;
        display: flex;
        justify-content: flex-end;
        margin-inline-start: auto;
        border-radius: 6px;
    }

    .line-tip-target:focus-visible {
        outline: 2px solid var(--primary-color);
        outline-offset: 1px;
    }

    /* On one centre line: each part a flex box of its own, the grade cut short first. */
    .line-rest {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
        overflow: hidden;
        white-space: nowrap;
        font-size: 13px;
        line-height: 20px;
        color: var(--secondary-text-color);
    }

    .line-grade {
        flex: 0 1 auto;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .line-part {
        flex: none;
        display: inline-flex;
        align-items: center;
        gap: 3px;
    }

    .sep {
        flex: none;
        opacity: 0.6;
    }

    /* The tooltip's box, as the other cards' popups: a block for each station. */
    .tip {
        position: absolute;
        z-index: 3;
        right: 6px;
        top: calc(100% + 6px);
        width: min(300px, calc(100% - 12px));
        box-sizing: border-box;
        padding: 8px;
        border-radius: 8px;
        font-size: 11px;
        line-height: 15px;
        color: var(--primary-text-color);
        background: var(--card-background-color, #fff);
        border: 1px solid var(--divider-color);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
        pointer-events: none;
    }

    .tip.above {
        top: auto;
        bottom: calc(100% + 6px);
    }

    .tip[hidden] {
        display: none;
    }

    .tip.pinned {
        pointer-events: auto;
    }

    .tip-in {
        --look-pad: 8px;
    }

    .tip-block + .tip-block {
        margin-top: 8px;
    }

    .tip-title {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 12px;
        line-height: 16px;
        font-weight: 600;
        --mdc-icon-size: 13px;
    }

    .tip-title ha-icon,
    .tip-panel ha-icon {
        display: flex;
        flex: none;
    }

    .tip-title ha-icon {
        color: var(--secondary-text-color);
    }

    .tip-text {
        color: var(--secondary-text-color);
    }

    .tip-panel {
        display: flex;
        align-items: center;
        gap: 4px;
        margin-top: 4px;
        padding: 3px 6px;
        border-radius: 6px;
        background: color-mix(in srgb, var(--secondary-text-color) 6%, transparent);
        --mdc-icon-size: 13px;
    }

    .tip-panel ha-icon {
        color: var(--warning-color, #ffa600);
    }

    @media (hover: hover) {
        button.row:hover::after,
        button.tile:hover {
            background: color-mix(in srgb, var(--secondary-text-color) 12%, transparent);
        }

        .grade:hover .grade-word {
            text-decoration: underline;
        }

        .pill.warn:hover {
            border-color: var(--secondary-text-color);
        }

        .line-tip-target:hover .line-rest {
            color: var(--primary-text-color);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .part {
            transition: none;
        }
    }
`;
