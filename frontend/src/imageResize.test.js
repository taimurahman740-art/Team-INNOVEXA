// @vitest-environment jsdom
import {afterEach, describe, expect, it, vi} from "vitest";
import {MAX_SIDE, prepareImage} from "./imageResize.js";

afterEach(() => vi.unstubAllGlobals());

describe("prepareImage", () => {
  it("sends a small JPEG unchanged", async () => {
    const file = new File([new Uint8Array([255, 216, 255, 224])], "small.jpg", {type: "image/jpeg"});
    const data = await prepareImage(file);
    expect(data.startsWith("data:image/jpeg;base64,")).toBe(true);
  });

  it("rejects files that are not images", async () => {
    const file = new File(["hello"], "notes.txt", {type: "text/plain"});
    await expect(prepareImage(file)).rejects.toThrow(/photo/i);
  });

  it("shrinks a large photo to a JPEG no wider than the limit", async () => {
    class FakeImage {
      constructor() { this.naturalWidth = 4000; this.naturalHeight = 3000; }
      set src(_url) { setTimeout(() => this.onload(), 0); }
    }
    vi.stubGlobal("Image", FakeImage);
    vi.stubGlobal("URL", {...URL, createObjectURL: () => "blob:x", revokeObjectURL: () => {}});
    const canvas = {getContext: () => ({fillRect() {}, drawImage() {}, fillStyle: ""}), toDataURL: () => "data:image/jpeg;base64,AAAA"};
    const create = vi.spyOn(document, "createElement").mockImplementation(tag => (tag === "canvas" ? canvas : null));
    const big = new File([new Uint8Array(3 * 1024 * 1024)], "big.jpg", {type: "image/jpeg"});
    const data = await prepareImage(big);
    create.mockRestore();
    expect(data).toBe("data:image/jpeg;base64,AAAA");
    expect(canvas.width).toBe(MAX_SIDE);
    expect(canvas.height).toBe(1200);
  });
});
