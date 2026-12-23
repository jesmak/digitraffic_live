import { expect, test, vi } from "vitest";

// A file of its own, as the first copy has to be loaded into a page that has none.
test("the road cameras card registers itself and its editor once, however many times its file is loaded", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);

    await import("../src/road-cameras-card");
    const card = customElements.get("road-cameras-card");
    const editor = customElements.get("road-cameras-card-editor");
    vi.resetModules();
    await import("../src/road-cameras-card");

    expect(card).toBeDefined();
    expect(editor).toBeDefined();
    expect(customElements.get("road-cameras-card")).toBe(card);
    expect(customElements.get("road-cameras-card-editor")).toBe(editor);
    expect((window as unknown as { customCards: unknown[] }).customCards).toEqual([
        {
            type: "road-cameras-card",
            name: "Road cameras",
            description: expect.any(String),
            documentationURL: "https://github.com/jesmak/digitraffic_live#road-cameras-card",
            preview: true,
        },
    ]);
    expect(info).toHaveBeenCalledTimes(1);
    expect(info.mock.calls[0]?.[0]).toContain("ROAD-CAMERAS-CARD");
});
