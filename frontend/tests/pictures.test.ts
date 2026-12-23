import { beforeEach, expect, it, vi } from "vitest";

import { Pictures } from "../src/pictures";
import { FakeImage } from "./fake-image";

const picture = (key: string, url = key) => ({ key, url });

beforeEach(() => FakeImage.install());

it("shows a picture only once it has loaded, and keeps it until the next one has", () => {
    const changed = vi.fn();
    const pictures = new Pictures(changed);
    pictures.want("v", picture("1"));
    expect(pictures.shown("v")).toBeUndefined();
    expect(pictures.settled("v")).toBe(false);
    FakeImage.load("1");
    expect(pictures.shown("v")?.src).toContain("1");
    expect(changed).toHaveBeenCalledTimes(1);
    pictures.want("v", picture("2"));
    expect(pictures.shown("v")?.src).toContain("1");
    FakeImage.load("2");
    expect(pictures.shown("v")?.src).toContain("2");
    expect(pictures.settled("v")).toBe(true);
});

it("has one picture of a view on its way at a time, and skips those passed meanwhile", () => {
    const pictures = new Pictures(() => undefined);
    for (const key of ["1", "2", "3", "4"]) pictures.want("v", picture(key));
    pictures.want("other", picture("5"));
    expect(FakeImage.asked()).toEqual(["1", "5"]);
    FakeImage.load("1");
    expect(FakeImage.asked()).toEqual(["1", "5", "4"]);
});

it("doesn't load the same picture again when only its address changes", () => {
    const pictures = new Pictures(() => undefined);
    pictures.want("v", picture("1", "1?token=a"));
    FakeImage.load("1?token=a");
    pictures.want("v", picture("1", "1?token=b"));
    expect(FakeImage.asked()).toEqual(["1?token=a"]);
});

it("tries a failed picture again only at another address", () => {
    const pictures = new Pictures(() => undefined);
    pictures.want("v", picture("1", "1?token=a"));
    FakeImage.fail("1?token=a");
    expect(pictures.failed("v")).toBe(true);
    pictures.want("v", picture("1", "1?token=a"));
    expect(FakeImage.asked()).toHaveLength(1);
    pictures.want("v", picture("1", "1?token=b"));
    expect(pictures.failed("v")).toBe(false);
    expect(FakeImage.asked()).toEqual(["1?token=a", "1?token=b"]);
});

it("doesn't tell the pictures' server which page asks", () => {
    new Pictures(() => undefined).want("v", picture("1"));
    expect(FakeImage.made[0].referrerPolicy).toBe("no-referrer");
    expect(FakeImage.made[0].policyWhenAsked).toBe("no-referrer");
});
