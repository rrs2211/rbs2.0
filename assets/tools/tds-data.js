/* TDS rates and thresholds for tax year 2026-27 (Income-tax Act, 2025, section 393).
   Shared by tds-calculator.html and tds-applicability-checker.html. Budget 2026 did not change
   resident TDS rates or thresholds; they are the ones set by Finance Act 2025. Old (1961 Act)
   section numbers are kept because forms, invoices and most people still use them.
   th: threshold amount. tt: how it is measured:
     single+agg (194C), agg (year total), month (rent per month), txn (per transaction),
     ge (consideration of this amount or more), excess (TDS only on the part above th), none.
   who: payer classes that must deduct. ind = individual/HUF whose turnover was within the
   tax-audit limit last year; inda = individual/HUF above it; co = company; firm = firm or LLP;
   oth = trust, society, AOP, government; any = everyone. */
window.RB_TDS = {
  updated: '18 December 2026',
  noPan: 0.20,
  rows: [
    { id: 'contract', label: 'Contractor or sub-contractor (works, job work, labour, advertising, transport, catering)', old: '194C', sec: '393(1), Table sl. 6(i)',
      th: 30000, th2: 100000, tt: 'single+agg', rate: { ind: 0.01, other: 0.02 }, who: ['inda', 'co', 'firm', 'oth'], m194: true,
      note: 'No TDS for a transporter who owns 10 or fewer goods carriages and gives you a declaration with PAN.' },
    { id: 'prof', label: 'Professional fees (doctors, lawyers, CAs, consultants, architects), royalty, non-compete fees', old: '194J', sec: '393(1), Table sl. 6(iii)',
      th: 50000, tt: 'agg', rate: { all: 0.10 }, who: ['inda', 'co', 'firm', 'oth'], m194: true,
      note: 'The ₹50,000 limit applies separately to professional fees, technical fees, royalty and non-compete fees.' },
    { id: 'tech', label: 'Fees for technical services, call centres, royalty on films', old: '194J', sec: '393(1), Table sl. 6(iii)',
      th: 50000, tt: 'agg', rate: { all: 0.02 }, who: ['inda', 'co', 'firm', 'oth'], m194: true },
    { id: 'director', label: "Director's sitting fees or commission (not salary)", old: '194J', sec: '393(1), Table sl. 6(iii)',
      th: 0, tt: 'none', rate: { all: 0.10 }, who: ['co'] },
    { id: 'comm', label: 'Commission or brokerage (not insurance)', old: '194H', sec: '393(1), Table sl. 1(ii)',
      th: 20000, tt: 'agg', rate: { all: 0.02 }, who: ['inda', 'co', 'firm', 'oth'], m194: true },
    { id: 'inscomm', label: 'Insurance commission', old: '194D', sec: '393(1), Table sl. 1(i)',
      th: 20000, tt: 'agg', rate: { co: 0.10, other: 0.02 }, who: ['inda', 'co', 'firm', 'oth'] },
    { id: 'rentb', label: 'Rent for land, building or furniture (paid by a business)', old: '194-I(b)', sec: '393(1), Table sl. 2(ii)',
      th: 50000, tt: 'month', rate: { all: 0.10 }, who: ['inda', 'co', 'firm', 'oth'], form15: true },
    { id: 'rentp', label: 'Rent for plant, machinery or equipment', old: '194-I(a)', sec: '393(1), Table sl. 2(ii)',
      th: 50000, tt: 'month', rate: { all: 0.02 }, who: ['inda', 'co', 'firm', 'oth'], form15: true },
    { id: 'renti', label: 'Rent paid by an individual or HUF not under tax audit (house, shop, office)', old: '194-IB', sec: '393(1), Table sl. 2(i)',
      th: 50000, tt: 'month', rate: { all: 0.02 }, who: ['ind'],
      note: 'Deduct once, from the rent for the last month of the year or of the tenancy. No TAN needed: pay with your PAN in the challan-cum-statement (old Form 26QC).' },
    { id: 'property', label: 'Buying immovable property other than agricultural land, from a resident', old: '194-IA', sec: '393(1), Table sl. 3(i)',
      th: 5000000, tt: 'ge', rate: { all: 0.01 }, who: ['any'],
      note: 'Applies when the price or the stamp duty value is ₹50 lakh or more; TDS is on the higher of the two. No TAN needed: pay with your PAN in the challan-cum-statement (old Form 26QB).' },
    { id: 'intbank', label: 'Interest on bank, co-operative bank or post office deposits', old: '194A', sec: '393(1), Table sl. 5(ii)',
      th: 50000, thSenior: 100000, tt: 'agg', rate: { all: 0.10 }, who: ['bank'], form15: true },
    { id: 'intoth', label: 'Interest on loans, deposits or advances (from a business, not a bank)', old: '194A', sec: '393(1), Table sl. 5(iii)',
      th: 10000, tt: 'agg', rate: { all: 0.10 }, who: ['inda', 'co', 'firm', 'oth'], form15: true },
    { id: 'intsec', label: 'Interest on securities (debentures, bonds)', old: '193', sec: '393(1), Table sl. 5(i)',
      th: 10000, tt: 'agg', rate: { all: 0.10 }, who: ['co', 'firm', 'oth', 'inda'], form15: true },
    { id: 'dividend', label: 'Dividend paid by a company', old: '194', sec: '393(1), Table sl. 7',
      th: 10000, tt: 'agg', rate: { all: 0.10 }, who: ['co'], form15: true },
    { id: 'mf', label: 'Income from mutual fund units (IDCW)', old: '194K', sec: '393(1), Table sl. 4(i)',
      th: 10000, tt: 'agg', rate: { all: 0.10 }, who: ['mf'], form15: true },
    { id: 'goods', label: 'Buying goods (buyer turnover above ₹10 crore last year)', old: '194Q', sec: '393(1), Table sl. 8(ii)',
      th: 5000000, tt: 'excess', rate: { all: 0.001 }, noPan: 0.05, who: ['big'],
      note: 'TDS applies only to purchases above ₹50 lakh from one seller in the year, and only if your turnover last year was above ₹10 crore. Not needed if the seller collects TCS.' },
    { id: 'perq', label: 'Benefit or perquisite given to a business associate (gifts, trips, free samples)', old: '194R', sec: '393(1), Table sl. 8(iv)',
      th: 20000, tt: 'agg', rate: { all: 0.10 }, who: ['inda', 'co', 'firm', 'oth'] },
    { id: 'big194m', label: 'Contract work, professional fees or commission paid by an individual or HUF not under tax audit', old: '194M', sec: '393(1), Table sl. 6(ii)',
      th: 5000000, tt: 'agg', rate: { all: 0.02 }, who: ['ind'],
      note: 'Covers personal payments too, such as a contractor building your house. No TAN needed: pay with your PAN (old Form 26QD).' },
    { id: 'partner', label: "Partner's salary, remuneration, commission, bonus or interest (paid by a firm or LLP)", old: '194T', sec: '393(3), Table sl. 7',
      th: 20000, tt: 'agg', rate: { all: 0.10 }, who: ['firm'] },
    { id: 'lottery', label: 'Winnings from lottery, crossword, card games, betting', old: '194B', sec: '393(3), Table sl. 1',
      th: 10000, tt: 'txn', rate: { all: 0.30 }, who: ['any'] },
    { id: 'vda', label: 'Buying crypto or other virtual digital assets', old: '194S', sec: '393(1), Table sl. 8(vi)',
      th: 10000, thInd: 50000, tt: 'agg', rate: { all: 0.01 }, who: ['any'],
      note: 'The limit is ₹50,000 a year where the buyer is an individual or HUF not under tax audit, ₹10,000 otherwise.' },
    { id: 'nri', label: 'Any taxable payment to a non-resident (fees, interest, rent, royalty)', old: '195', sec: '393(2)',
      th: 0, tt: 'none', rate: { nri: true }, who: ['any'],
      note: 'The rate depends on the income and the tax treaty, and there is no threshold. Individuals must deduct too. Talk to us before you pay.' },
    { id: 'nriprop', label: 'Buying property from a non-resident (NRI seller, held over 2 years)', old: '195', sec: '393(2)',
      th: 0, tt: 'none', rate: { all: 0.13 }, who: ['any'],
      note: 'About 12.5% plus surcharge and 4% cess (13% up to ₹50 lakh, 14.3% up to ₹1 crore, 14.95% above), on the whole price unless the seller has a lower deduction certificate. From 1 April 2026 a resident buyer can pay it with their PAN, no TAN needed.' }
  ]
};
