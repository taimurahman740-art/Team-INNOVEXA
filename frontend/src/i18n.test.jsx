// @vitest-environment jsdom
import {afterEach, describe, expect, it} from "vitest";
import {LANGUAGES, makeTranslator, startTranslator, tr} from "./i18n.js";
import zh from "./locales/zh.js";
import ne from "./locales/ne.js";
import bn from "./locales/bn.js";
import vi from "./locales/vi.js";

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

describe("Chinese, Nepali, Bangla and Vietnamese", () => {
  it("offers six languages", () => {
    expect(LANGUAGES.map(([c]) => c)).toEqual(["en", "ko", "zh", "ne", "bn", "vi"]);
  });

  it("translates fixed text, durations, dates and sentences", () => {
    const z = makeTranslator(zh), n = makeTranslator(ne), b = makeTranslator(bn);
    expect(z("Submit report")).toBe(zh.dict["Submit report"]);
    expect(n("3 h ago")).toBe("3 घण्टा अघि");
    expect(b("Nov 29, 2026")).toBe("29 নভেম্বর 2026");
    expect(b("Report #2 updated to Resolved.")).toBe("রিপোর্ট #2-এর অবস্থা 'সমাধান হয়েছে' হয়েছে।");
    expect(makeTranslator(vi)("Open 3 days")).toBe("Chưa xong 3 ngày");
  });

  it("leaves unknown text in English", () => {
    expect(makeTranslator(bn)("Water leaking from ceiling")).toBeNull();
  });

  it("every locale translates the same strings", () => {
    const keys = Object.keys(zh.dict).sort();
    expect(Object.keys(ne.dict).sort()).toEqual(keys);
    expect(Object.keys(bn.dict).sort()).toEqual(keys);
    expect(Object.keys(vi.dict).sort()).toEqual(keys);
    // Chinese alone sets its own list separator ("、") and joiner.
    const templates = Object.keys(zh.t).filter(k => k !== "sep" && k !== "join").sort();
    expect(Object.keys(ne.t).sort()).toEqual(templates);
    expect(Object.keys(bn.t).sort()).toEqual(templates);
    expect(Object.keys(vi.t).sort()).toEqual(templates);
  });
});
