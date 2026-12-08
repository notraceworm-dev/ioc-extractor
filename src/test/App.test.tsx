import { describe, expect, it, beforeEach, afterEach, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";
import { STORAGE_KEY } from "../data/storage";

function mockClipboard() {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  return writeText;
}

beforeEach(() => {
  mockClipboard();
  Object.defineProperty(URL, "createObjectURL", {
    value: vi.fn().mockReturnValue("blob:mock"),
    configurable: true,
  });
  Object.defineProperty(URL, "revokeObjectURL", { value: vi.fn(), configurable: true });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("main screen", () => {
  it("loads the sample and shows classified, deduplicated results", async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByText("Nothing pasted yet")).toBeInTheDocument();
    expect(screen.getByText(/Part of the SOC Toolkit/)).toBeInTheDocument();
    expect(screen.getByText("Privacy: runs locally")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Load sample/ }));
    const table = await screen.findByRole("table", {}, { timeout: 4000 });

    expect(within(table).getAllByText("CVE-2026-21445").length).toBeGreaterThan(0);
    expect(
      within(table).getAllByText(/hxxps:\/\/login-microsoftonline\[\.\]example\[\.\]net/).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText("22 visible")).toBeInTheDocument();
    expect(screen.getByText("5 hidden — known benign")).toBeInTheDocument();
    expect(screen.getByText("5 hidden — private / reserved")).toBeInTheDocument();
    expect(screen.getByText(/Analyzed locally in \d+ ms/)).toBeInTheDocument();
  });

  it("filters by type counter, searches and reveals hidden rows", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /Load sample/ }));
    const table = await screen.findByRole("table", {}, { timeout: 4000 });

    await user.click(screen.getByRole("button", { name: /^Domain 4$/ }));
    expect(within(table).getAllByRole("row")).toHaveLength(5);

    await user.click(screen.getByRole("button", { name: /^All types$/ }));
    const search = screen.getByLabelText("Search indicators");
    await user.type(search, "CVE");
    expect(within(table).getAllByRole("row")).toHaveLength(4);
    expect(within(table).getAllByText("CVE-2026-21445").length).toBeGreaterThan(0);

    await user.clear(search);
    const revealButtons = screen.getAllByRole("button", { name: "Reveal" });
    await user.click(revealButtons[1] as HTMLElement);
    await waitFor(() => expect(screen.getByText("27 visible")).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Hide again" })).toBeInTheDocument();
    expect(within(table).getAllByText(/Private\/Reserved: RFC 1918 private/).length).toBeGreaterThan(0);
  });

  it("switches defang/refang display and copies a value", async () => {
    const user = userEvent.setup();
    const writeText = mockClipboard();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /Load sample/ }));
    const table = await screen.findByRole("table", {}, { timeout: 4000 });

    expect(
      within(table).getAllByText(/hxxps:\/\/login-microsoftonline\[\.\]example\[\.\]net/).length,
    ).toBeGreaterThan(0);
    await user.click(screen.getByLabelText("Defang"));
    await waitFor(() =>
      expect(
        within(table).getAllByText(
          "https://login-microsoftonline.example.net/common/oauth2/authorize?client_id=contoso-retail",
        ).length,
      ).toBeGreaterThan(0),
    );

    const cveCell = within(table).getAllByText("CVE-2026-21445")[0] as HTMLElement;
    const row = cveCell.closest("tr") as HTMLElement;
    await user.click(within(row).getByRole("button", { name: /Copy CVE-2026-21445/ }));
    expect(writeText).toHaveBeenCalledWith("CVE-2026-21445");
    await waitFor(() => expect(within(row).getByText("Copied")).toBeInTheDocument());
  });

  it("selects all visible rows and exports CSV", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /Load sample/ }));
    await screen.findByRole("table", {}, { timeout: 4000 });

    await user.click(screen.getByRole("button", { name: "Select all" }));
    expect(screen.getByText("22 of 22 selected")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Download CSV" }));
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
    const blob = (URL.createObjectURL as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[0] as Blob;
    await expect(blob.text()).resolves.toContain("type,value,count,first_line,tags,context");
  });

  it("loads a dropped text file and reports unsupported files", async () => {
    const user = userEvent.setup();
    render(<App />);

    const input = screen.getByTestId("file-input") as HTMLInputElement;
    const file = new File(["visit hxxp://evil[.]example[.]com/x and 198[.]51[.]100[.]9"], "alert.txt", {
      type: "text/plain",
    });
    await user.upload(input, file);

    expect(await screen.findByText("alert.txt")).toBeInTheDocument();
    const table = await screen.findByRole("table", {}, { timeout: 4000 });
    expect(within(table).getAllByText(/198\[\.\]51\[\.\]100\[\.\]9/).length).toBeGreaterThan(0);

    const bad = new File(["MZ"], "payload.exe", { type: "application/octet-stream" });
    fireEvent.change(input, { target: { files: [bad] } });
    expect(await screen.findByText(/Unsupported file type/)).toBeInTheDocument();
  });

  it("shows an empty message for input without indicators", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(screen.getByLabelText("Paste text, logs or a report"), "just some prose with 1.2.3.4.5");
    expect(await screen.findByText("No indicators match", {}, { timeout: 4000 })).toBeInTheDocument();
  });

  it("excludes ambiguous file-extension domains from machine exports by default", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(
      screen.getByLabelText("Paste text, logs or a report"),
      "see README.md and evil.example-bad.com",
    );
    const table = await screen.findByRole("table", {}, { timeout: 4000 });
    expect(within(table).getAllByText(/readme\[\.\]md/).length).toBeGreaterThan(0);
    expect(within(table).getAllByText("Ambiguous (file-extension TLD)").length).toBeGreaterThan(0);

    expect(
      screen.getByText(/1 ambiguous domain excluded from hunting and blocking exports \(setting\)/),
    ).toBeInTheDocument();

    await user.click(screen.getByLabelText(/Include ambiguous file-extension domains/));
    await waitFor(() =>
      expect(
        screen.queryByText(/ambiguous domain excluded from hunting and blocking exports/),
      ).toBeNull(),
    );
    expect(within(table).getAllByText(/readme\[\.\]md/).length).toBeGreaterThan(0);
  });
});

describe("settings persistence", () => {
  it("persists toggles across reloads and resets them", async () => {
    const user = userEvent.setup();
    const first = render(<App />);
    const toggle = screen.getByLabelText("Hide known-benign");
    expect(toggle).toBeChecked();

    await user.click(toggle);
    await waitFor(() => {
      expect(window.localStorage.getItem(STORAGE_KEY)).toContain("hideBenign");
    });

    first.unmount();
    render(<App />);
    expect(screen.getByLabelText("Hide known-benign")).not.toBeChecked();

    await user.click(screen.getByRole("button", { name: /Reset settings/ }));
    expect(screen.getByLabelText("Hide known-benign")).toBeChecked();
  });

  it("clears all saved data", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByLabelText("Hide private / reserved IPs"));
    await waitFor(() => expect(window.localStorage.getItem(STORAGE_KEY)).toBeTruthy());

    await user.click(screen.getByRole("button", { name: /Clear all data/ }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.getByLabelText("Hide private / reserved IPs")).toBeChecked();
  });
});
