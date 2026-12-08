import { describe, expect, it, vi } from "vitest";
vi.mock("../db/connection", () => ({ getDB: vi.fn() }));
import { getDB } from "../db/connection.js";
import { getMyWellnessSummary } from "../services/wellness/wellness.service.js";

describe("personal wellness program history", () => {
  it("includes completed enrollment cards while keeping user and tenant scope", async () => {
    const enrollments = [
      { enrollment_id: 1, program_id: 100, enrollment_status: "enrolled", progress_percentage: 25 },
      { enrollment_id: 2, program_id: 101, enrollment_status: "completed", progress_percentage: 100 },
    ];
    const chains: Record<string, any[]> = {};
    const db = vi.fn((table: string) => {
      const rows = table.startsWith("wellness_enrollments") ? enrollments : [];
      const chain: any = {};
      for (const method of ["join", "where", "whereIn", "select", "orderBy"]) chain[method] = vi.fn(() => chain);
      chain.count = vi.fn((expression: string) => Promise.resolve([{ [expression.split(" as ")[1]]: 0 }]));
      chain.then = (resolve: (data: any[]) => unknown) => Promise.resolve(rows).then(resolve);
      (chains[table] ??= []).push(chain);
      return chain;
    });
    vi.mocked(getDB).mockReturnValue(db as any);
    const result = await getMyWellnessSummary(7, 42);
    expect(result.enrolled_programs).toEqual(enrollments);
    const enrollmentQuery = chains["wellness_enrollments as we"][0];
    expect(enrollmentQuery.where).toHaveBeenCalledWith({ "we.organization_id": 7, "we.user_id": 42 });
    expect(enrollmentQuery.whereIn).toHaveBeenCalledWith("we.status", ["enrolled", "in_progress", "completed"]);
    expect(enrollmentQuery.select.mock.calls[0]).toContain("we.status as enrollment_status");
  });
});
