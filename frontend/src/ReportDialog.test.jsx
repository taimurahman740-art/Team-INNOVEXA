// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {afterEach,describe,expect,it,vi} from "vitest";
import {cleanup,render,screen} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ReportDialog from "./ReportDialog.jsx";

vi.mock("./api.js",()=>({classifyImage:vi.fn(),postIssue:vi.fn()}));
import * as api from "./api.js";
afterEach(()=>{cleanup();vi.clearAllMocks();vi.restoreAllMocks();});

const backdrop=()=>document.querySelector(".dialog-backdrop");

describe("report dialog",()=>{
  it("closes at once from an outside click when nothing was entered",async()=>{
    const user=userEvent.setup();
    const onClose=vi.fn();
    render(<ReportDialog onClose={onClose} onSaved={vi.fn()} onTrack={vi.fn()}/>);
    await user.pointer({keys:"[MouseLeft>]",target:backdrop()});
    expect(onClose).toHaveBeenCalled();
  });

  it("asks before throwing away a half-written report",async()=>{
    const user=userEvent.setup();
    const onClose=vi.fn();
    const confirm=vi.spyOn(window,"confirm").mockReturnValue(false);
    render(<ReportDialog onClose={onClose} onSaved={vi.fn()} onTrack={vi.fn()}/>);
    await user.type(screen.getByLabelText("Issue title"),"Broken light");
    await user.pointer({keys:"[MouseLeft>]",target:backdrop()});
    await user.keyboard("{Escape}");
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(onClose).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("shows the server's own reason when a report is rejected",async()=>{
    const user=userEvent.setup();
    api.postIssue.mockRejectedValue(Object.assign(new Error("Building must be at least 2 characters"),{status:422}));
    render(<ReportDialog onClose={vi.fn()} onSaved={vi.fn()} onTrack={vi.fn()}/>);
    await user.type(screen.getByLabelText("Issue title"),"Broken light");
    await user.type(screen.getByLabelText("Description"),"The light flickers");
    await user.type(screen.getByLabelText("Building"),"Library");
    await user.click(screen.getByRole("button",{name:"Submit report"}));
    expect(await screen.findByRole("alert")).toHaveTextContent("Building must be at least 2 characters");
  });

  it("says the server is unreachable only for connection failures",async()=>{
    const user=userEvent.setup();
    api.postIssue.mockRejectedValue(Object.assign(new Error("Cannot reach the campus server."),{network:true}));
    render(<ReportDialog onClose={vi.fn()} onSaved={vi.fn()} onTrack={vi.fn()}/>);
    await user.type(screen.getByLabelText("Issue title"),"Broken light");
    await user.type(screen.getByLabelText("Description"),"The light flickers");
    await user.type(screen.getByLabelText("Building"),"Library");
    await user.click(screen.getByRole("button",{name:"Submit report"}));
    expect(await screen.findByRole("alert")).toHaveTextContent(/check that the campus server is reachable/i);
  });
});
