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

describe("photo buttons",()=>{
  it("offers Take photo and Choose file; phones and browsers without a webcam API use the camera app",async()=>{
    const user=userEvent.setup();
    render(<ReportDialog onClose={vi.fn()} onSaved={vi.fn()} onTrack={vi.fn()}/>);
    const cameraInput=screen.getByLabelText("Take photo with camera");
    expect(cameraInput).toHaveAttribute("capture","environment");
    const click=vi.spyOn(cameraInput,"click");
    await user.click(screen.getByRole("button",{name:"Take photo"}));
    expect(click).toHaveBeenCalled();
    expect(screen.getByRole("button",{name:"Choose file"})).toBeInTheDocument();
  });

  it("opens the live camera on a laptop, and Escape closes only the camera",async()=>{
    const user=userEvent.setup();
    const onClose=vi.fn();
    Object.defineProperty(navigator,"mediaDevices",{configurable:true,value:{getUserMedia:vi.fn(()=>new Promise(()=>{}))}});
    render(<ReportDialog onClose={onClose} onSaved={vi.fn()} onTrack={vi.fn()}/>);
    await user.click(screen.getByRole("button",{name:"Take photo"}));
    expect(await screen.findByRole("dialog",{name:"Take a photo"})).toBeInTheDocument();
    expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalled();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog",{name:"Take a photo"})).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    delete navigator.mediaDevices;
  });
});
