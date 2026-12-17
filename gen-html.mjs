// index.html 생성: 연봉표를 계산 엔진에서 직접 뽑는다. 요율을 바꾸면 다시 실행할 것.
import { writeFileSync } from 'node:fs'
import { calculate } from './src/lib/salary.ts'
const U = 'https://brag.io.kr/apps/salary-net-kr/'
const T = '2027 연봉 실수령액 계산기 — 연봉별 월급 실수령액표'
const D = '2027년 4대보험 요율과 근로소득 간이세액표로 연봉 실수령액을 계산합니다. 연봉 3천만원부터 1억원까지 월 실수령액표, 2026년과의 차이, 연봉 비교까지.'
const won = (n) => `${n.toLocaleString('ko-KR')}원`
const run = (man, year) => calculate({ year, annualGross: man * 10000, nonTaxMonthly: 200000, dependents: 1, children: 0, severanceIncluded: false })
const name = (m) => (m === 10000 ? '1억원' : `${m.toLocaleString('ko-KR')}만원`)
const td = 'border-b border-gray-200 py-2 pr-2'
const rows = [2700, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 7000, 8000, 9000, 10000].map((m) => {
  const a = run(m, 2027), b = run(m, 2026)
  return `<tr><td class="${td}">${name(m)}</td><td class="${td} font-semibold text-gray-900">${won(a.netMonthly)}</td><td class="${td}">${won(a.totalDeductionMonthly)}</td><td class="${td}">-${won(b.netMonthly - a.netMonthly)}</td></tr>`
}).join('')
const r5 = run(5000, 2027)
const faq = [
  ['2027년에 연봉 5,000만원이면 월 실수령액은 얼마인가요?', `부양가족 없이 본인만 있고 식대 20만원이 비과세라면 월 ${won(r5.netMonthly)}입니다. 세전 월급 ${won(r5.monthlyGross)}에서 4대보험과 세금으로 ${won(r5.totalDeductionMonthly)}을 뗍니다.`],
  ['2027년에는 왜 실수령액이 줄어드나요?', '국민연금 근로자 부담이 4.75%에서 5.0%로, 장기요양보험이 건강보험료의 13.14%에서 13.90%로 오르기 때문입니다. 건강보험료율은 3.595%로 그대로입니다.'],
  ['식대 20만원은 왜 빼고 계산하나요?', '회사에서 식사를 따로 주지 않고 식대로 월 20만원까지 주는 돈은 비과세라 세금과 4대보험을 매기지 않습니다. 식대 항목이 없다면 비과세액을 0원으로 바꾸세요.'],
  ['실제 월급명세서와 왜 조금 다른가요?', '국민연금은 이번 달 월급이 아니라 신고된 기준소득월액으로 매기고, 소득세는 간이세액표의 80%, 100%, 120% 중 고른 비율로 뗍니다. 상여금이나 수당이 있는 달도 달라집니다.'],
]
const ld = { '@context': 'https://schema.org', '@graph': [
  { '@type': 'WebApplication', name: '연봉 실수령액 계산기', url: U, applicationCategory: 'FinanceApplication', operatingSystem: 'Web', inLanguage: 'ko', description: D, offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' } },
  { '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) } ] }
const h2 = 'mt-10 text-lg font-bold text-gray-900'
writeFileSync('index.html', `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${T}</title>
    <meta name="description" content="${D}" />
    <link rel="canonical" href="${U}" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="ko_KR" />
    <meta property="og:url" content="${U}" />
    <meta property="og:title" content="2027 연봉 실수령액 계산기" />
    <meta property="og:description" content="내 연봉에서 4대보험과 세금을 빼면 매달 얼마가 들어올까" />
    <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
  </head>
  <body class="bg-gray-50">
    <div id="root"></div>
    <article class="mx-auto max-w-3xl break-keep px-4 pb-40 text-sm leading-relaxed text-gray-600">
      <h2 class="${h2}">2027년 연봉별 월 실수령액표</h2>
      <p class="mt-2">공제대상가족 본인 1명, 식대 월 20만원 비과세, 퇴직금 별도 기준입니다.</p>
      <table class="mt-3 w-full text-left text-xs tabular-nums sm:text-sm"><thead><tr><th class="${td}">연봉</th><th class="${td}">월 실수령액</th><th class="${td}">월 공제액</th><th class="${td}">2026년 대비</th></tr></thead><tbody>${rows}</tbody></table>
      <h2 class="${h2}">자주 묻는 질문</h2>
      <dl>${faq.map(([q, a]) => `<dt class="mt-4 font-semibold text-gray-900">${q}</dt><dd class="mt-1">${a}</dd>`).join('')}</dl>
      <p class="mt-8">시급으로 받는다면 <a class="underline" href="https://brag.io.kr/apps/alba-pay/">알바 월급 계산기</a>, 회사를 옮긴다면 <a class="underline" href="https://brag.io.kr/apps/severance-calc/">퇴직금·실업급여 계산기</a>를 써 보세요.</p>
      <p class="mt-4">근거: <a class="underline" href="https://www.law.go.kr/LSW/flDownload.do?flSeq=164357181&amp;bylClsCd=110201">소득세법 시행령 별표 2 근로소득 간이세액표</a>. 2026년 12월 17일 기준으로 정리했고, 2027년에 간이세액표가 개정되면 소득세 금액이 달라질 수 있습니다.</p>
    </article>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`)
