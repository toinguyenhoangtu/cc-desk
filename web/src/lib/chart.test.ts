import { describe, expect, it } from "vitest";
import { barRects, linePath, niceTicks, scaleLinear, stepPath } from "./chart";
describe("scaleLinear", () => {
  it("nội suy tuyến tính, có thể đảo chiều", () => {
    const y = scaleLinear([0, 10], [100, 0]);
    expect(y(0)).toBe(100);
    expect(y(10)).toBe(0);
    expect(y(2.5)).toBe(75);
  });
  it("domain suy biến trả về giữa range", () => expect(scaleLinear([3, 3], [0, 10])(3)).toBe(5));
});
describe("niceTicks", () => {
  it("mốc tròn phủ khoảng giá trị", () => {
    expect(niceTicks(0, 10, 5)).toEqual([0, 2, 4, 6, 8, 10]);
    expect(niceTicks(0, 97, 4)).toEqual([0, 50, 100]);
  });
  it("số thập phân không dính sai số float", () => expect(niceTicks(0, 0.5, 5)).toEqual([0, 0.1, 0.2, 0.3, 0.4, 0.5]));
  it("toàn số 0 vẫn có trục [0, 1]", () => expect(niceTicks(0, 0, 4)).toEqual([0, 0.5, 1]));
  it("một giá trị dương mở về 0", () => expect(niceTicks(5, 5, 5)[0]).toBe(0));
  it("đầu vào hỏng → rỗng", () => {
    expect(niceTicks(NaN, 1)).toEqual([]);
    expect(niceTicks(0, 1, 0)).toEqual([]);
  });
});
describe("linePath / stepPath", () => {
  const pts = [
    { x: 0, y: 10 },
    { x: 10, y: 4.256 },
    { x: 20, y: 8 },
  ];
  it("linePath", () => expect(linePath(pts)).toBe("M0 10 L10 4.26 L20 8"));
  it("stepPath đổi mức ở giữa hai điểm", () => expect(stepPath(pts)).toBe("M0 10 H5 V4.26 H10 H15 V8 H20"));
  it("rỗng", () => {
    expect(linePath([])).toBe("");
    expect(stepPath([])).toBe("");
  });
});
describe("barRects", () => {
  it("cột cao theo tỉ lệ so với max", () => {
    const r = barRects([0, 5, 10], { width: 34, height: 20, gap: 2 });
    expect(r).toEqual([
      { x: 0, y: 20, w: 10, h: 0 },
      { x: 12, y: 10, w: 10, h: 10 },
      { x: 24, y: 0, w: 10, h: 20 },
    ]);
  });
  it("toàn 0 hoặc rỗng không chia cho 0", () => {
    expect(barRects([0, 0], { width: 10, height: 10, gap: 0 }).every((b) => b.h === 0)).toBe(true);
    expect(barRects([], { width: 10, height: 10 })).toEqual([]);
  });
  it("giá trị âm coi như 0", () => expect(barRects([-3, 3], { width: 10, height: 10, gap: 0 })[0].h).toBe(0));
});
