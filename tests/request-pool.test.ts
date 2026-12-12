import { expect, test, vi } from "vitest";
import { RequestPool, isFresh } from "../apps/web/src/utils/request-pool";
test("coalesces concurrent requests and releases completed entries", async () => {
  const pool = new RequestPool<number>();
  const task = vi.fn(async () => 42);
  expect(await Promise.all([pool.run("a", task), pool.run("a", task)])).toEqual(
    [42, 42],
  );
  expect(task).toHaveBeenCalledTimes(1);
  await pool.run("a", task);
  expect(task).toHaveBeenCalledTimes(2);
});
test("releases rejected entries and checks expiration boundaries", async () => {
  const pool = new RequestPool<number>();
  await expect(
    pool.run("a", async () => {
      throw Error("failed");
    }),
  ).rejects.toThrow();
  expect(await pool.run("a", async () => 1)).toBe(1);
  expect(isFresh(100, 50, 149)).toBe(true);
  expect(isFresh(100, 50, 150)).toBe(false);
});
