// @vitest-environment jsdom
import {afterEach, describe, expect, it} from "vitest";
import {startTranslator, tr} from "./i18n.js";

afterEach(() => { document.body.innerHTML = ""; document.documentElement.lang = "en"; });
const tick = () => new Promise(r => setTimeout(r, 0));

describe("Korean translation", () => {
  it("translates fixed text, times, dates and routing reasons", () => {
    expect(tr("Report issue")).toBe("문제 신고");
    expect(tr("1 day 6 h ago")).toBe("1일 6시간 전");
    expect(tr("Nov 29, 2026")).toBe("2026년 11월 29일");
    expect(tr("Routed to Plumbing Maintenance: category Plumbing predicted from the photo.")).toBe("배관 유지보수팀(으)로 배정: 분류 '배관', 사진을 바탕으로 예측.");
  });

  it("leaves what people wrote alone", () => {
    expect(tr("Water dripping in the Engineering Building lobby")).toBeNull();
    expect(tr("INX-A1B2C3")).toBeNull();
  });

  it("switches the page to Korean and back to English, skipping user content", async () => {
    document.body.innerHTML = `<h1>Overview</h1><input placeholder="Search reports"><textarea>Overview</textarea><p translate="no">Overview</p>`;
    const stop = startTranslator("ko");
    expect(document.documentElement.lang).toBe("ko");
    expect(document.querySelector("h1").textContent).toBe("개요");
    expect(document.querySelector("input").placeholder).toBe("신고 검색");
    expect(document.querySelector("textarea").value).toBe("Overview");
    expect(document.querySelector("p").textContent).toBe("Overview");

    // Text React adds later is translated too.
    const late = document.createElement("span"); late.textContent = "Mark resolved"; document.body.append(late);
    await tick();
    expect(late.textContent).toBe("해결 완료");

    stop();
    startTranslator("en");
    expect(document.documentElement.lang).toBe("en");
    expect(document.querySelector("h1").textContent).toBe("Overview");
    expect(late.textContent).toBe("Mark resolved");
    expect(document.querySelector("input").placeholder).toBe("Search reports");
  });
});
