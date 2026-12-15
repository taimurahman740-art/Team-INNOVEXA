// @vitest-environment jsdom
import {afterEach, describe, expect, it, vi} from "vitest";
import {cleanup, render, screen, within} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";

vi.mock("./api.js", () => ({getIssuePhotos: vi.fn().mockResolvedValue({image_data: null, resolution_image: null}), 
  getCampusMap: vi.fn(() => Promise.resolve({buildings: [{id: 10, open: 2, in_progress: 1, high: 1, categories: {Plumbing: 2}}], other_open: 1})),
  sendMeToo: vi.fn(() => Promise.resolve({count: 4, joined: true, priority: "Medium"})),
  getIssueTracking: vi.fn(),
}));
import * as api from "./api.js";
import CampusMap from "./CampusMap.jsx";
import MeTooButton from "./MeToo.jsx";
import TrackIssue from "./TrackIssue.jsx";

afterEach(() => { cleanup(); localStorage.clear(); vi.clearAllMocks(); });

describe("campus map", () => {
  it("lists buildings with open reports and opens a building card", async () => {
    const onReportHere = vi.fn();
    render(<CampusMap live lang="en" onReportHere={onReportHere}/>);
    const item = await screen.findByRole("button", {name: /Tongmyong University Library/});
    expect(screen.getByText(/1 open report at other places/)).toBeInTheDocument();
    await userEvent.click(item);
    expect(screen.getByRole("heading", {name: "Tongmyong University Library"})).toBeInTheDocument();
    expect(screen.getByText("중앙도서관")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", {name: "Report a problem here"}));
    expect(onReportHere).toHaveBeenCalledWith("Tongmyong University Library");
  });

  it("does not ask the server while it is unreachable", () => {
    render(<CampusMap live={false} lang="en"/>);
    expect(api.getCampusMap).not.toHaveBeenCalled();
    expect(screen.getByText("Counts appear when the campus server answers.")).toBeInTheDocument();
  });
});

describe("me too", () => {
  it("counts once per device", async () => {
    render(<MeTooButton issue={{id: 5, status: "Submitted", me_too: 3}}/>);
    await userEvent.click(screen.getByRole("button", {name: /I see this problem too/}));
    expect(api.sendMeToo).toHaveBeenCalledWith(5, expect.stringMatching(/^[A-Za-z0-9_-]+$/));
    expect(await screen.findByRole("button", {name: /You also see this problem\. 4 in total/})).toBeDisabled();
  });

  it("is not offered on resolved reports", () => {
    render(<MeTooButton issue={{id: 6, status: "Resolved", me_too: 2}}/>);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("parcel-style tracking", () => {
  it("shows the stage, the usual fix time and before and after photos", async () => {
    api.getIssueTracking.mockResolvedValue({
      tracking_code: "INX-ABC", title: "Leaking tap", category: "Plumbing", priority: "Medium", status: "In Progress", department: "Plumbing Maintenance",
      created_at: new Date().toISOString(), history: [{old_status: null, new_status: "Submitted", changed_at: new Date().toISOString()}, {old_status: "Submitted", new_status: "In Progress", changed_at: new Date().toISOString()}],
      assigned: true, me_too: 2, expected_hours: 30, expected_basis: "category:5", photo: "data:image/png;base64,AAAA", resolution_image: null,
    });
    render(<TrackIssue initialCode="INX-ABC"/>);
    expect(await screen.findByRole("heading", {name: "Being repaired"})).toBeInTheDocument();
    const steps = screen.getByRole("list", {name: "Report progress"});
    expect(within(steps).getByText("Being repaired").closest("li")).toHaveAttribute("aria-current", "step");
    expect(screen.getByText("Usually fixed in about 30 h")).toBeInTheDocument();
    expect(screen.getByText("2 other people also reported seeing this.")).toBeInTheDocument();
    expect(screen.getByAltText("Your photo of the problem")).toBeInTheDocument();
    expect(screen.getByText("The repair photo appears here when staff finish")).toBeInTheDocument();
  });
});
