import { afterEach, describe, expect, it, vi } from "vitest";
import { downloadFile, exportFilename } from "../lib/download";

describe("exportFilename", () => {
  it("uses the app slug and ISO date", () => {
    expect(exportFilename("ioc-extractor", "csv", new Date("2026-12-09T12:00:00Z"))).toBe(
      "ioc-extractor-2026-12-09.csv",
    );
  });
});

describe("downloadFile", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("creates a Blob URL and clicks a download link", async () => {
    const createObjectURL = vi.fn().mockReturnValue("blob:mock");
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, "createObjectURL", { value: createObjectURL, configurable: true });
    Object.defineProperty(URL, "revokeObjectURL", { value: revokeObjectURL, configurable: true });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    vi.useFakeTimers();

    downloadFile("test.csv", "a,b", "text/csv");

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    const blob = createObjectURL.mock.calls[0]?.[0] as Blob;
    expect(blob.type).toBe("text/csv");
    await expect(blob.text()).resolves.toBe("a,b");
    expect(click).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1500);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock");
  });

  it("accepts a Blob directly", () => {
    const createObjectURL = vi.fn().mockReturnValue("blob:mock");
    Object.defineProperty(URL, "createObjectURL", { value: createObjectURL, configurable: true });
    Object.defineProperty(URL, "revokeObjectURL", { value: vi.fn(), configurable: true });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    downloadFile("x.txt", new Blob(["hi"]));
    expect(createObjectURL.mock.calls[0]?.[0]).toBeInstanceOf(Blob);
  });
});
