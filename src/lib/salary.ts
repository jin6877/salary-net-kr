// ============================================================
// 연봉 실수령액 계산. 연도별 요율은 RATES 한 곳만 고치면 된다.
// ============================================================
import { TAX_TABLE, TAX_TOP } from "./taxTable.ts";

export type Year = 2026 | 2027;

// 4대보험 요율은 모두 근로자 부담분. longTermCare 는 건강보험료 대비.
// 고용보험: 1.0% 인상안은 입법예고(2026-09-22) 단계라 2027년도 현행 0.9%. 공포되면 여기와 안내 문구를 고친다.
// 국민연금 기준소득월액 상·하한은 2026.7~2027.6 적용. 2027년 7월 새 고시 반영 필요.
export const RATES: Record<Year, {
  nationalPension: number; healthInsurance: number; longTermCare: number; employment: number; npMin: number; npMax: number;
}> = {
  2026: { nationalPension: 0.0475, healthInsurance: 0.03595, longTermCare: 0.1314, employment: 0.009, npMin: 410_000, npMax: 6_590_000 },
  2027: { nationalPension: 0.05, healthInsurance: 0.03595, longTermCare: 0.139, employment: 0.009, npMin: 410_000, npMax: 6_590_000 },
};

// --- 비과세 기본값 (월) ---
export const DEFAULT_NONTAX_MONTHLY = 200_000; // 식대 (월 20만원)

export interface CalcInput {
  year: Year;
  annualGross: number; // 세전 연봉 (원)
  nonTaxMonthly: number; // 월 비과세액 (원)
  dependents: number; // 공제대상가족 수 (본인 포함)
  children: number; // 공제대상가족 중 8세 이상 20세 이하 자녀 수
  severanceIncluded: boolean; // 연봉에 퇴직금 포함 여부
}

export interface DeductionItem {
  key: string;
  label: string;
  monthly: number;
}

export interface CalcResult {
  // 월 기준
  monthlyGross: number; // 월 세전 (퇴직금 제외 반영)
  taxableMonthly: number; // 과세 대상 월급
  nonTaxMonthly: number;
  deductions: DeductionItem[];
  totalDeductionMonthly: number;
  netMonthly: number; // 월 실수령
  // 연 기준
  annualGrossUsed: number; // 계산에 쓰인 연봉(퇴직금 제외 시 보정)
  netAnnual: number;
  totalDeductionAnnual: number;
}

function round(n: number): number {
  return Math.round(n);
}

/** 10원 미만 버림 */
const floor10 = (n: number) => Math.floor(n / 10 + 1e-7) * 10;

/**
 * 근로소득 간이세액 (월). 공식 표를 그대로 조회한다.
 * family: 본인 포함 공제대상가족 수(1~11), children: 그중 8세 이상 20세 이하 자녀 수
 */
export function monthlyIncomeTax(taxable: number, family: number, children: number): number {
  const f = Math.min(11, Math.max(1, Math.floor(family))) - 1;
  let tax = 0;
  if (taxable >= 10_000_000) {
    const over = (from: number, rate: number) => (taxable - from) * rate;
    tax = TAX_TOP[f];
    if (taxable > 87_000_000) tax += 31_034_600 + over(87_000_000, 0.45);
    else if (taxable > 45_000_000) tax += 13_394_600 + over(45_000_000, 0.42);
    else if (taxable > 30_000_000) tax += 7_394_600 + over(30_000_000, 0.4);
    else if (taxable > 28_000_000) tax += 6_610_600 + over(28_000_000, 0.98 * 0.4);
    else if (taxable > 14_000_000) tax += 1_397_000 + over(14_000_000, 0.98 * 0.38);
    else if (taxable > 10_000_000) tax += 25_000 + over(10_000_000, 0.98 * 0.35);
  } else {
    let lo = 0;
    let hi = TAX_TABLE.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (TAX_TABLE[m][0] * 1000 <= taxable) lo = m + 1;
      else hi = m;
    }
    tax = lo ? TAX_TABLE[lo - 1][f + 1] ?? 0 : 0;
  }
  const credit = children <= 0 ? 0 : children === 1 ? 20_830 : 45_830 + (children - 2) * 33_330;
  return floor10(Math.max(0, tax - credit));
}

export function calculate(input: CalcInput): CalcResult {
  const { year, annualGross, nonTaxMonthly, dependents, children, severanceIncluded } = input;

  // 퇴직금 포함 연봉이면 13으로 나눠 실제 월 지급분 추정(13분의 1이 퇴직금적립 가정)
  const annualGrossUsed = severanceIncluded ? (annualGross * 12) / 13 : annualGross;

  const monthlyGross = annualGrossUsed / 12;
  const taxableMonthly = Math.max(0, monthlyGross - nonTaxMonthly);

  const r = RATES[year];
  const npBase = Math.floor(Math.min(r.npMax, Math.max(r.npMin, taxableMonthly)) / 1000) * 1000;
  const nationalPension = taxableMonthly > 0 ? floor10(npBase * r.nationalPension) : 0;
  const health = floor10(taxableMonthly * r.healthInsurance);
  const longTerm = floor10(health * r.longTermCare);
  const employment = floor10(taxableMonthly * r.employment);
  const incomeTax = monthlyIncomeTax(taxableMonthly, dependents, children);
  const localTax = floor10(incomeTax * 0.1);

  const deductions: DeductionItem[] = [
    { key: "np", label: "국민연금", monthly: round(nationalPension) },
    { key: "health", label: "건강보험", monthly: round(health) },
    { key: "ltc", label: "장기요양보험", monthly: round(longTerm) },
    { key: "emp", label: "고용보험", monthly: round(employment) },
    { key: "tax", label: "근로소득세", monthly: round(incomeTax) },
    { key: "local", label: "지방소득세", monthly: round(localTax) },
  ];

  const totalDeductionMonthly = deductions.reduce((s, d) => s + d.monthly, 0);
  const netMonthly = round(monthlyGross) - totalDeductionMonthly;

  return {
    monthlyGross: round(monthlyGross),
    taxableMonthly: round(taxableMonthly),
    nonTaxMonthly,
    deductions,
    totalDeductionMonthly,
    netMonthly,
    annualGrossUsed: round(annualGrossUsed),
    netAnnual: netMonthly * 12,
    totalDeductionAnnual: totalDeductionMonthly * 12,
  };
}

export function formatKRW(n: number): string {
  return Math.round(n).toLocaleString("ko-KR");
}

// 억/만원 단위 사람이 읽기 좋은 표기
export function formatEok(n: number): string {
  const eok = Math.floor(n / 100_000_000);
  const man = Math.floor((n % 100_000_000) / 10_000);
  const parts: string[] = [];
  if (eok > 0) parts.push(`${eok}억`);
  if (man > 0) parts.push(`${man.toLocaleString("ko-KR")}만`);
  if (parts.length === 0) return `${n.toLocaleString("ko-KR")}원`;
  return parts.join(" ") + "원";
}
