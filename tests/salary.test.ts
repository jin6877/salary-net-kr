import assert from "node:assert/strict";
import { test } from "node:test";
import { calculate, monthlyIncomeTax, type Year } from "../src/lib/salary.ts";

const run = (annualGross: number, year: Year = 2027, o = {}) =>
  calculate({ year, annualGross, nonTaxMonthly: 200_000, dependents: 1, children: 0, severanceIncluded: false, ...o });

test("간이세액표 원문 값", () => {
  assert.equal(monthlyIncomeTax(3_000_000, 1, 0), 74_350);
  assert.equal(monthlyIncomeTax(3_019_999, 3, 0), 31_940);
  assert.equal(monthlyIncomeTax(3_000_000, 11, 0), 0);
  assert.equal(monthlyIncomeTax(5_000_000, 4, 0), 219_100);
  assert.equal(monthlyIncomeTax(9_999_999, 2, 0), 1_428_170);
  assert.equal(monthlyIncomeTax(10_000_000, 1, 0), 1_507_400);
  assert.equal(monthlyIncomeTax(1_000_000, 1, 0), 0);
});
test("1천만원 초과 구간은 경계에서 이어진다", () => {
  for (const x of [28_000_000, 30_000_000, 45_000_000, 87_000_000])
    assert.ok(Math.abs(monthlyIncomeTax(x + 1, 1, 0) - monthlyIncomeTax(x, 1, 0)) <= 10, String(x));
  assert.equal(monthlyIncomeTax(14_000_000, 1, 0), 1_507_400 + 1_397_000);
});
test("8~20세 자녀 공제", () => {
  assert.equal(monthlyIncomeTax(5_000_000, 3, 1), 217_020);
  assert.equal(monthlyIncomeTax(5_000_000, 5, 3), 121_190);
  assert.equal(monthlyIncomeTax(2_000_000, 3, 2), 0);
});
test("2027년 연봉 5천만원", () => {
  const r = run(50_000_000);
  assert.deepEqual(r.deductions.map((d) => d.monthly), [198_300, 142_600, 19_820, 35_700, 190620, 19060]);
  assert.equal(r.netMonthly + r.totalDeductionMonthly, r.monthlyGross);
});
test("국민연금 상한", () => {
  assert.equal(run(120_000_000).deductions[0].monthly, 329_500);
  assert.equal(run(120_000_000, 2026).deductions[0].monthly, 313_020);
});
