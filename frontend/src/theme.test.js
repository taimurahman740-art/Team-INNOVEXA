// @vitest-environment jsdom
import {afterEach, describe, expect, it, vi} from "vitest";
import {THEME_KEY, applyTheme, initialTheme, resolveTheme} from "./theme.js";

function systemDark(dark) {
  window.matchMedia = vi.fn().mockReturnValue({matches: dark, addEventListener: vi.fn(), removeEventListener: vi.fn()});
}

describe("Light / Dark / Auto", () => {
  afterEach(() => { localStorage.clear(); delete document.documentElement.dataset.theme; });

  it("starts on Auto when nothing is saved", () => {
    expect(initialTheme()).toBe("auto");
  });

  it("Auto follows the phone or computer", () => {
    systemDark(true); expect(resolveTheme("auto")).toBe("dark");
    systemDark(false); expect(resolveTheme("auto")).toBe("light");
  });

  it("Light and Dark ignore the phone or computer", () => {
    systemDark(true); expect(resolveTheme("light")).toBe("light");
    systemDark(false); expect(resolveTheme("dark")).toBe("dark");
  });

  it("applies and remembers the choice", () => {
    systemDark(false);
    applyTheme("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem(THEME_KEY)).toBe("dark");
    expect(initialTheme()).toBe("dark");
  });
});
