import { queryView } from "@/lib/machines/queryView";

describe("queryView", () => {
  it("is pending until there is data", () => {
    expect(queryView({ data: undefined, isError: false })).toEqual({
      status: "pending",
    });
  });

  it("is an error only when the load failed with nothing to show", () => {
    const error = new Error("offline");
    expect(queryView({ data: undefined, isError: true, error })).toEqual({
      status: "error",
      error,
    });
  });

  it("keeps showing loaded data when a background refetch fails", () => {
    const error = new Error("offline");
    expect(queryView({ data: [1, 2], isError: true, error })).toEqual({
      status: "ready",
      data: [1, 2],
      refreshError: error,
    });
    expect(queryView({ data: [], isError: true, error })).toEqual({
      status: "empty",
      refreshError: error,
    });
  });

  it("treats an empty list and null as empty by default", () => {
    expect(queryView({ data: [], isError: false })).toEqual({
      status: "empty",
    });
    expect(queryView({ data: null, isError: false })).toEqual({
      status: "empty",
    });
    expect(queryView({ data: { id: 1 }, isError: false })).toEqual({
      status: "ready",
      data: { id: 1 },
    });
  });

  it("takes a custom emptiness rule", () => {
    expect(
      queryView({ data: { rows: [] }, isError: false }, (d) => !d.rows.length),
    ).toEqual({ status: "empty" });
  });
});
