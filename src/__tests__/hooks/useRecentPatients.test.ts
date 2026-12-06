import { act, renderHook } from "@testing-library/react";
import {
  clearRecentPatients,
  rememberPatient,
  useRecentPatients,
} from "@/hooks/useRecentPatients";

const KEY = "sabai.recent-patients.v1";

describe("useRecentPatients", () => {
  beforeEach(() => clearRecentPatients());

  it("lists the most recent first", () => {
    const { result } = renderHook(() => useRecentPatients());
    act(() => {
      rememberPatient(1);
      rememberPatient(2);
      rememberPatient(1);
    });
    expect(result.current.recentIds).toEqual([1, 2]);
  });

  it("follows other tabs", () => {
    const { result } = renderHook(() => useRecentPatients());
    act(() => rememberPatient(1));

    // Another tab opened patient 5.
    act(() => {
      localStorage.setItem(KEY, "[5,1]");
      window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    });
    expect(result.current.recentIds).toEqual([5, 1]);

    // Another tab signed out (or cleared storage).
    act(() => {
      localStorage.clear();
      window.dispatchEvent(new StorageEvent("storage", { key: null }));
    });
    expect(result.current.recentIds).toEqual([]);
  });

  it("ignores other keys", () => {
    const { result } = renderHook(() => useRecentPatients());
    act(() => rememberPatient(1));
    const before = result.current.recentIds;
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: "other" }));
    });
    expect(result.current.recentIds).toBe(before);
  });
});
