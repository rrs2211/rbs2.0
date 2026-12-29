/* RBGPT (formerly RB FinBuddy), the site's help assistant: a rule-based FAQ chat (no AI, no server). Gives short general answers on tax and the
   group's other work, then hands over to a booking, the contact form or WhatsApp.
   Answers live in FAQ below; edit them there. Loaded by site.js on every page except the CA firm page. */
(function () {
  'use strict';
  var d = document, w = window, C = w.RBS || {};
  if (d.getElementById('rbc')) return;

  var me = d.currentScript && d.currentScript.src;
  var base = me ? me.replace(/chat\.js(\?.*)?$/, '') : '/assets/';
  var face = base + 'brand/finbuddy.svg';
  var css = d.createElement('link'); css.rel = 'stylesheet'; css.href = base + 'chat.css'; d.head.appendChild(css);

  // Practice names must match the options of the "Practice" list on /contact.
  var P = { tax: 'Not sure', legal: 'Legal and tax litigation', cons: 'Consulting (R B Shah Consultancy LLP)',
    mgmt: 'Management consulting', us: 'US tax and compliance', apps: 'Platforms: XpensR, TaxTalk or TaskHub',
    jobs: 'Careers', none: 'Not sure' };

  // Each answer: id, topic, question, keywords (lower case), answer (HTML), read-more link, contact practice.
  var FAQ = [
    // Income tax
    { id: 'itr-due', t: 'it', q: 'When is my income-tax return due?', k: 'itr due date deadline last date file return july filing when',
      a: 'For tax year 2026-27 (April 2026 to March 2027), the return for most salaried people, pensioners and NRIs is due by <b>31 July 2027</b>. Businesses, professionals and cases that need a tax audit have later dates. The compliance calendar lists every date.',
      more: ['Compliance calendar', '/compliance-calendar'], p: 'tax' },
    { id: 'regime', t: 'it', q: 'New regime or old regime: which is better for me?', k: 'new old regime slab slabs 115bac choose switch 12 lakh rebate standard deduction',
      a: 'The new regime is the default. A salaried person earning up to about <b>₹12.75 lakh</b> pays no tax under it, thanks to the ₹75,000 standard deduction and the rebate. The old regime usually wins only if you have ₹5.5 lakh to ₹8 lakh of deductions (80C, 80D, HRA, home loan). Salaried people without business income can choose again every year when they file.',
      more: ['New vs old regime, with salary examples', '/insights/new-vs-old-tax-regime-fy-2026-27'], p: 'tax' },
    { id: 'refund', t: 'it', q: 'My income-tax refund has not come. What do I do?', k: 'refund delayed pending not received stuck late money back bank validate',
      a: 'The usual reasons are a bank account that is not pre-validated on the portal, a return that was never e-verified, figures that don\'t match your AIS or Form 26AS, or the refund being adjusted against an old demand. Check the status on the e-filing portal first. If you filed on time, interest at 0.5% a month is added to a late refund.',
      more: ['Refund delayed? How to fix it', '/insights/income-tax-refund-delayed-how-to-fix'], p: 'tax' },
    { id: 'notice', t: 'it', q: 'I received an income-tax notice', k: 'notice income tax intimation scrutiny demand assessment reassessment 143 148 order penalty letter',
      a: 'Don\'t ignore it, and don\'t reply in a hurry either. Note the section, the deadline and what is being asked. Many notices are simple mismatches that a short reply fixes; scrutiny, reassessment and penalty notices need a careful, documented response. Our litigation team handles replies, appeals and hearings for income tax and GST.',
      more: ['Tax notices and litigation', '/legal'], p: 'legal' },
    { id: 'advance', t: 'it', q: 'Do I have to pay advance tax?', k: 'advance tax instalment installment 15 march december june september interest 234',
      a: 'Yes, if your tax for the year, after TDS, will be <b>₹10,000 or more</b>. It is paid in four instalments: 15% by 15 June, 45% by 15 September, 75% by 15 December and 100% by 15 March. Resident seniors (60+) with no business income are exempt. Paying late costs interest.',
      more: ['Advance tax calculator', '/insights/advance-tax-15-march-2027-calculator'], p: 'tax' },
    { id: 'capgains', t: 'it', q: 'How are shares and mutual funds taxed?', k: 'capital gains shares mutual fund equity ltcg stcg stock sell harvest 12.5 1.25',
      a: 'For listed shares and equity funds held over 12 months, gains above <b>₹1.25 lakh</b> a year are taxed at 12.5%. Held 12 months or less, gains are taxed at 20%. Debt funds bought after March 2023 are taxed at your slab rate. Our capital gains calculator works out your gain and tax, including property with indexation.',
      more: ['Capital gains tax calculator', '/capital-gains-calculator'], p: 'tax' },
    { id: 'newact', t: 'it', q: 'What changed with the Income-tax Act, 2025?', k: 'income tax act 2025 new act 1961 section number tax year changed form 16 130',
      a: 'The new Act replaced the 1961 Act from <b>1 April 2026</b>. Slabs and rates did not change. "Tax year" replaces previous year and assessment year, section numbers changed, and some forms were renumbered (Form 16 is now Form 130). Our section finder maps old sections to new ones.',
      more: ['Section finder, old to new', '/insights/income-tax-act-2025-section-finder-old-to-new'], p: 'tax' },
    { id: 'docs', t: 'it', q: 'What documents do I need to file my return?', k: 'documents papers need checklist file return itr form 16 ais pan aadhaar',
      a: 'Usually: PAN and Aadhaar, Form 16 (now Form 130) from your employer, your AIS and Form 26AS from the portal, bank interest certificates, capital gains statements from your broker or fund house, rent receipts and investment proofs if you use the old regime, and details of any property or foreign assets. We tell you exactly what is missing once we see your AIS.',
      more: ['Salaried tax checklist', '/insights/salaried-tax-checklist-before-31-march-2027'], p: 'tax' },
    { id: 'property', t: 'it', q: 'How is a property sale taxed?', k: 'property sale sell house land flat building indexation tds 194ia real estate',
      a: 'Property held for more than 24 months gives a long-term gain, taxed at 12.5% without indexation. For land or buildings bought before 23 July 2024, resident individuals can pick 20% with indexation if that is lower. The buyer deducts 1% TDS above ₹50 lakh, and much more when the seller is an NRI. You can save tax by reinvesting in a house or specified bonds.',
      more: ['Selling property: tax and TDS', '/insights/selling-property-tds-indexation-nri-sellers'], p: 'tax' },
    { id: 'hra', t: 'it', q: 'How is HRA exemption worked out?', k: 'hra house rent allowance exemption rent receipts metro landlord pan',
      a: 'Under the old regime, the exempt HRA is the lowest of: HRA actually received, rent paid minus 10% of salary, and 50% of salary in the eight big cities (Mumbai, Delhi, Kolkata, Chennai, Bengaluru, Hyderabad, Pune, Ahmedabad) or 40% elsewhere. Give your landlord\'s PAN if rent is above ₹1 lakh a year. The new regime gives no HRA exemption.',
      more: ['HRA: 50% in eight cities', '/insights/hra-50-percent-eight-cities'], p: 'tax' },
    { id: 'deductions', t: 'it', q: 'Which deductions can I claim?', k: 'deduction deductions 80c 80d 80ccd nps lic ppf elss mediclaim health insurance save tax investment',
      a: 'In the old regime the main ones are: up to <b>₹1.5 lakh</b> for PPF, ELSS, life insurance, EPF, tuition fees and home-loan principal (80C), health insurance up to ₹25,000 (₹50,000 for seniors), an extra ₹50,000 for your own NPS contribution, and home-loan interest. The new regime allows only a few, such as the standard deduction and your employer\'s NPS contribution. Section numbers changed under the new Act, but the limits stayed.',
      more: ['Old vs new regime calculator', '/tax-regime-calculator'], p: 'tax' },
    { id: 'homeloan', t: 'it', q: 'What tax benefit do I get on a home loan?', k: 'home loan housing loan interest principal 24b emi house benefit',
      a: 'In the old regime, interest on a loan for a house you live in is deductible up to <b>₹2 lakh</b> a year, and the principal counts in the ₹1.5 lakh 80C limit. For a let-out house, all the interest is deductible against the rent, with any loss set off up to ₹2 lakh. The new regime gives no deduction for a self-occupied house.',
      p: 'tax' },
    { id: 'renttds', t: 'it', q: 'Do I have to deduct TDS on the rent I pay?', k: 'tds rent landlord 194ib tenant deduct 50000 month',
      a: 'An individual tenant paying more than <b>₹50,000 a month</b> in rent deducts 2% TDS, even without a TAN, and files it with Form 26QC. If the landlord is an NRI, TDS applies on any amount and at a much higher rate, and you need a TAN.',
      p: 'tax' },
    { id: 'gifts', t: 'it', q: 'Is a gift taxable?', k: 'gift gifts taxable relative parents wedding marriage cash received',
      a: 'Gifts from relatives (parents, spouse, siblings, children and other close family) are tax-free, whatever the amount, and so are gifts received on your wedding. Gifts from others are taxed in your hands if they add up to more than <b>₹50,000</b> in a year. Income earned later on a gift to your spouse may be added back to your income.',
      p: 'tax' },
    { id: 'presumptive', t: 'it', q: 'Can I pay tax on presumptive income?', k: 'presumptive 44ad 44ada small business professional profit 8 percent 6 percent 50 percent books accounts',
      a: 'Small businesses with turnover up to <b>₹2 crore</b> (₹3 crore if cash receipts are 5% or less) can declare 8% of turnover as profit, or 6% of digital receipts, without keeping full books. Professionals with receipts up to ₹50 lakh (₹75 lakh with 5% or less in cash) can declare 50%. Once you leave the scheme, you can\'t come back for five years.',
      p: 'tax' },
    { id: 'taxaudit', t: 'it', q: 'Do I need a tax audit?', k: 'tax audit 44ab turnover limit 1 crore 10 crore audit required',
      a: 'A business needs a tax audit if turnover is above <b>₹1 crore</b>, or above ₹10 crore when cash receipts and payments are each 5% or less. For professionals the limit is ₹50 lakh of receipts (₹75 lakh with little cash). Declaring less than the presumptive profit can also bring in an audit.',
      p: 'tax' },
    { id: 'tdsreturn', t: 'it', q: 'When is TDS paid and filed?', k: 'tds deposit payment return 24q 26q due date quarterly challan 7th',
      a: 'TDS deducted in a month is paid by the <b>7th</b> of the next month (30 April for March). Quarterly TDS returns are due by 31 July, 31 October, 31 January and 31 May. Late filing costs ₹200 a day, and late payment carries interest.',
      more: ['Compliance calendar', '/compliance-calendar'], p: 'tax' },
    { id: 'ais', t: 'it', q: 'My AIS shows income I didn\'t earn', k: 'ais tis 26as mismatch wrong income feedback annual information statement',
      a: 'Check it before you file. If an entry is wrong, duplicated or belongs to someone else, give feedback on the AIS itself on the e-filing portal; the department then checks it with the reporting bank or company. File your return on your correct figures and keep the proof, because a mismatch can lead to a notice.',
      p: 'tax' },
    { id: 'panaadhaar', t: 'it', q: 'What if my PAN is not linked to Aadhaar?', k: 'pan aadhaar link linking inoperative 1000 fee',
      a: 'An unlinked PAN becomes inoperative: refunds are held back and TDS and TCS are deducted at higher rates. You can still link it on the e-filing portal after paying a ₹1,000 fee; the PAN becomes operative again within about 30 days.',
      p: 'tax' },
    { id: 'seniors', t: 'it', q: 'What is different for senior citizens?', k: 'senior citizen 60 75 80 pension elderly retired parents',
      a: 'Seniors (60+) with no business income don\'t pay advance tax. In the old regime they get a higher basic exemption (₹3 lakh, or ₹5 lakh at 80+), ₹50,000 for health insurance and up to ₹50,000 deduction on interest. People aged 75+ with only pension and interest from the same bank can let the bank deduct the tax and need not file a return.',
      p: 'tax' },
    { id: 'appeal', t: 'it', q: 'How do I appeal against a tax order?', k: 'appeal cit appeals tribunal itat order disagree assessment 30 days',
      a: 'The first appeal against an income-tax order goes to the Commissioner (Appeals), within <b>30 days</b> of receiving it, and then to the Tribunal. For GST, the first appeal is due within three months. A delay can sometimes be condoned, but don\'t count on it. Pay or seek a stay of the disputed demand as the rules require.',
      more: ['Tax notices and litigation', '/legal'], p: 'legal' },
    { id: 'crypto', t: 'it', q: 'How is crypto taxed?', k: 'crypto bitcoin vda virtual digital asset nft coin token',
      a: 'Gains on crypto and other virtual digital assets are taxed at a flat <b>30%</b> (plus cess), with no deduction except the cost of buying. Losses can\'t be set off against other income or carried forward, and 1% TDS applies on sales above the threshold.',
      p: 'tax' },
    { id: 'late', t: 'it', q: 'I missed the return deadline', k: 'missed late belated deadline penalty fee 234f not filed forgot',
      a: 'You can usually still file a belated return, with a late fee and interest on any tax due. Some benefits are lost after the deadline, such as carrying forward business and capital losses. If the belated window has closed too, an updated return may still be possible. Tell us which year it is and we will tell you the route.',
      more: ['Compliance calendar', '/compliance-calendar'], p: 'tax' },

    // GST
    { id: 'gst-reg', t: 'gst', q: 'Do I need GST registration?', k: 'gst registration register threshold turnover 40 lakh 20 lakh gstin new',
      a: 'In Gujarat, registration is compulsory once turnover crosses <b>₹40 lakh</b> for goods or <b>₹20 lakh</b> for services. Some businesses must register whatever their turnover, such as interstate suppliers of goods and most e-commerce sellers. Low-risk applications are now approved within about three working days.',
      more: ['GST registration and composition', '/insights/gst-registration-composition-scheme-small-business'], p: 'tax' },
    { id: 'gst-comp', t: 'gst', q: 'Should I opt for the composition scheme?', k: 'composition scheme small business shop restaurant 1 percent cmp',
      a: 'Composition lets small businesses pay a flat 1% to 6% of turnover with simpler returns, up to a turnover of ₹1.5 crore for goods (₹50 lakh for services). The catch: you can\'t charge GST on your invoices or claim input tax credit, so it suits businesses that sell to consumers, not to other businesses.',
      more: ['GST registration and composition', '/insights/gst-registration-composition-scheme-small-business'], p: 'tax' },
    { id: 'gst-rates', t: 'gst', q: 'What are the GST rates now?', k: 'gst rate rates slab slabs 5 18 40 gst 2.0 percent',
      a: 'Since GST 2.0 most goods and services fall in two slabs, <b>5%</b> and <b>18%</b>, with 40% for a short list of sin and luxury goods. Some items are exempt. The right rate depends on the HSN or SAC code, so check yours before you reprice.',
      more: ['GST 2.0 and MSME pricing', '/insights/gst-2-two-slabs-msme-pricing'], p: 'tax' },
    { id: 'gst-itc', t: 'gst', q: 'Why is my input tax credit blocked?', k: 'itc input tax credit blocked denied reversed 2b mismatch supplier 17(5) ims',
      a: 'Most often the supplier hasn\'t filed or reported the invoice, so it is missing from your GSTR-2B. Other common reasons: the item is on the blocked list under section 17(5), you haven\'t paid the supplier within 180 days, or the time limit has passed. Reconcile 2B every month before filing GSTR-3B.',
      more: ['Ten reasons ITC gets blocked', '/insights/gst-input-tax-credit-blocked-reasons'], p: 'tax' },
    { id: 'gst-due', t: 'gst', q: 'When are GST returns due?', k: 'gstr 1 3b due date gst return monthly quarterly qrmp 11 20',
      a: 'For monthly filers, GSTR-1 is due on the 11th and GSTR-3B on the 20th of the next month. Small businesses on the quarterly (QRMP) scheme file GSTR-3B on the 22nd or 24th after the quarter and pay tax monthly. The annual return is due by 31 December.',
      more: ['Compliance calendar', '/compliance-calendar'], p: 'tax' },
    { id: 'einvoice', t: 'gst', q: 'Do I need e-invoices and e-way bills?', k: 'e invoice einvoice irn e way bill eway transport 5 crore 50000',
      a: 'E-invoicing (getting an IRN for each B2B invoice) is compulsory once your turnover in any year since 2017-18 has crossed <b>₹5 crore</b>. An e-way bill is needed to move goods worth more than ₹50,000 in a consignment, with a few exceptions.',
      p: 'tax' },
    { id: 'export', t: 'gst', q: 'How does GST work for exports?', k: 'export exporter lut igst refund zero rated foreign client services export',
      a: 'Exports are zero-rated. File a Letter of Undertaking (LUT) each year and export without paying IGST, then claim a refund of the unused input tax credit. Or pay IGST and claim that back. For export of services, the money must come in foreign exchange (or rupees where the RBI allows).',
      p: 'tax' },
    { id: 'gst-notice', t: 'gst', q: 'I received a GST notice', k: 'gst notice show cause scn drc demand audit cancellation suspended',
      a: 'Read the reply deadline first: GST notices often give 7 to 30 days. Mismatch notices (GSTR-1 vs 3B, or 3B vs 2B) are usually settled with a reconciliation. Show cause notices and demand orders need a documented reply and may lead to an appeal. Our litigation team handles both.',
      more: ['Tax notices and litigation', '/legal'], p: 'legal' },

    // NRI and foreign
    { id: 'nri-status', t: 'nri', q: 'Am I an NRI for tax purposes?', k: 'nri resident status residential days 182 120 rnor non resident india stay',
      a: 'It depends on days in India each tax year (April to March). You are resident if you stay <b>182 days or more</b>, or 60 days in the year plus 365 days in the previous four. For Indian citizens visiting India, the 60 days becomes 182 days, or 120 days if Indian income is above ₹15 lakh. Our residency calculator gives your status.',
      more: ['Residency calculator', '/tools'], p: 'tax' },
    { id: 'nri-file', t: 'nri', q: 'Does an NRI need to file a return in India?', k: 'nri file return india itr nro interest rent income refund tds',
      a: 'Yes, if Indian income (rent, NRO interest, capital gains and so on) is above the basic exemption, and it\'s worth filing anyway when too much TDS has been deducted, because only a return gets it back. NRE interest is tax-free in India; NRO interest is taxable with TDS. The usual due date is 31 July.',
      more: ['NRI tax in India, 2026', '/insights/nri-tax-india-2026-residency-filing'], p: 'tax' },
    { id: 'dtaa', t: 'nri', q: 'How do I avoid being taxed twice?', k: 'dtaa double tax treaty foreign tax credit ftc form 67 44 1116 avoid twice',
      a: 'Tax treaties (DTAA) decide which country taxes each kind of income, and the country where you are resident gives credit for tax paid in the other. In India the credit is claimed with Form 44 (old Form 67) before you file; in the US with Form 1116.',
      more: ['India-US treaty and tax credit', '/insights/india-us-dtaa-foreign-tax-credit'], p: 'tax' },
    { id: 'tcs', t: 'nri', q: 'How much TCS on money sent abroad?', k: 'tcs remittance lrs abroad foreign send money education travel tour 2 percent 20',
      a: 'From 1 April 2026, TCS on money sent abroad for education or medical treatment is 2% above ₹10 lakh a year, and overseas tour packages carry a flat 2%. Other LRS remittances (investments, gifts, family maintenance) still attract 20% above ₹10 lakh. TCS isn\'t a cost: you claim it back in your return or adjust it against TDS on salary.',
      more: ['TCS on foreign remittances', '/insights/tcs-2-percent-foreign-remittance-education-travel'], p: 'tax' },

    { id: 'nre-nro', t: 'nri', q: 'NRE or NRO account: what is the difference?', k: 'nre nro account difference repatriate repatriation 15ca 15cb send money abroad 1 million',
      a: 'An <b>NRE</b> account holds money earned abroad: interest is tax-free in India and the money can be taken back freely. An <b>NRO</b> account holds Indian income such as rent and dividends: interest is taxable with TDS, and you can send up to USD 1 million a year abroad from it with Forms 15CA and 15CB.',
      more: ['NRI tax in India, 2026', '/insights/nri-tax-india-2026-residency-filing'], p: 'tax' },
    { id: 'nri-property', t: 'nri', q: 'I am an NRI selling property in India', k: 'nri sell property lower tds certificate form 13 buyer deduct repatriate sale',
      a: 'The buyer must deduct TDS on the gain at the full rate, which can be far more than the tax you actually owe. Apply on the portal for a <b>lower deduction certificate</b> before the sale, so the buyer deducts only the right amount. You can repatriate the sale money with Forms 15CA and 15CB, within the RBI limits.',
      more: ['Selling property: tax and TDS', '/insights/selling-property-tds-indexation-nri-sellers'], p: 'tax' },
    { id: 'returning', t: 'nri', q: 'I am moving back to India. What changes?', k: 'returning nri moving back india rnor return home foreign income retire',
      a: 'For the first years back you are often "resident but not ordinarily resident" (RNOR), when most foreign income is still not taxed in India. Plan before you land: redesignate NRE and NRO accounts, decide on foreign retirement accounts and funds, and report foreign assets in your return once you become fully resident.',
      more: ['India and US residency rules', '/insights/residency-rules-india-us-income-taxability'], p: 'tax' },
    // US desk
    { id: 'us-who', t: 'us', q: 'Who prepares US returns at RB Shah?', k: 'us tax who prepares cpa ptin irs desk 1040 credentials',
      a: 'The US desk of R B Shah Consultancy LLP, India. Returns are prepared and signed under an IRS Preparer Tax Identification Number (PTIN). We are not a US CPA firm and don\'t do audit or attest work. We work in your time zone and you can pay in rupees if you live in India.',
      more: ['US tax and compliance', '/us'], p: 'us' },
    { id: 'us-due', t: 'us', q: 'When are US returns due?', k: 'us return due date april 15 1040 extension 4868 october deadline irs',
      a: 'Returns for 2026 are due on <b>15 April 2027</b>. Form 4868 extends the time to file to 15 October 2027, but not the time to pay: tax is still due in April. Americans living abroad get an automatic extension to 15 June.',
      more: ['What changes on your 2026 return', '/insights/one-big-beautiful-bill-2026-tax-return-changes'], p: 'us' },
    { id: 'fbar', t: 'us', q: 'Do I need to file an FBAR for my Indian accounts?', k: 'fbar fincen 114 fatca 8938 indian bank account nre nro foreign account report',
      a: 'If you are a US person and the total of your foreign accounts (NRE, NRO, FDs, demat, some insurance) went above <b>$10,000</b> at any point in the year, yes. It is due on 15 April with an automatic extension to 15 October. Form 8938 (FATCA) is separate and has higher thresholds. If you missed years and it wasn\'t wilful, the IRS streamlined procedures let you catch up with reduced or no penalties.',
      more: ['FBAR filing help', '/fbar-filing-help'], p: 'us' },
    { id: 'llc', t: 'us', q: 'I own a US LLC. What must I file?', k: 'llc 5472 us company delaware wyoming foreign owned 1120 penalty 25000',
      a: 'A single-member LLC owned by a non-US person must file Form 5472 with a pro forma Form 1120 every year, even with no US income. It is due by 15 April. The penalty for missing it is <b>$25,000</b> per form. There is an India side too: ODI reporting and Schedule FA in your Indian return.',
      more: ['Form 5472 filing', '/form-5472-filing'], p: 'us' },
    { id: 'pfic', t: 'us', q: 'I moved to the US. Are my Indian mutual funds a problem?', k: 'pfic 8621 mutual fund h1b green card moved us indian fund ulip etf dual status',
      a: 'Usually, yes. For US tax, Indian mutual funds and ETFs are PFICs, taxed harshly unless you make the right election, with Form 8621 for each fund. Your first year in the US may also be a dual-status year with its own choices. It is worth planning before you sell anything.',
      more: ['US tax filing for Indians in the US', '/us-tax-filing-for-indians'], p: 'us' },
    { id: 'itin', t: 'us', q: 'My spouse has no SSN. How do we file?', k: 'itin w7 spouse dependent ssn no social security number joint',
      a: 'A spouse or dependent who can\'t get a Social Security number applies for an <b>ITIN</b> with Form W-7, usually sent with the tax return and a certified copy of the passport. With an ITIN, you can file jointly and claim the credits that allow it.',
      p: 'us' },
    { id: 'state', t: 'us', q: 'Do I need to file a state return?', k: 'state return california new jersey new york texas florida washington moved states',
      a: 'Usually yes, in the state where you live, and sometimes in a state where you worked. Texas, Florida, Washington and a few others have no state income tax on wages. If you moved during the year, you may file part-year returns in both states.',
      p: 'us' },
    { id: 'us-fee', t: 'us', q: 'How much does a US return cost?', k: 'us fee price cost charge quote estimate how much 1040 fbar',
      a: 'Our US fee estimator gives an indicative range in a minute: pick the return, add FBAR, state returns or business filings, and send it to us. We confirm one fixed fee after seeing your documents.',
      more: ['US fee estimator', '/us-tax-quote'], p: 'us' },

    // Business, funding and consulting
    { id: 'subsidy', t: 'biz', q: 'What subsidies can my unit get in Gujarat?', k: 'subsidy subsidies gujarat incentive capital interest msme viksit industrial policy scheme grant',
      a: 'Under the Viksit Gujarat Industrial Policy 2026, MSMEs can get capital and interest subsidy, power tariff support, EPF reimbursement and quality and technology grants, with higher rates in less developed talukas. Eligibility depends on your sector, location and investment, and the claim has to be filed in time.',
      more: ['Viksit Gujarat Industrial Policy 2026', '/viksit-gujarat-industrial-policy-2026'], p: 'cons' },
    { id: 'tourism', t: 'biz', q: 'Is there a subsidy for hotels and tourism projects?', k: 'tourism hotel resort homestay heritage film theme park caravan event subsidy gujarat policy',
      a: 'Yes. Under the Gujarat Tourism Policy 2026-2030, a hotel or resort with at least 10 rooms and <b>₹50 lakh</b> of investment gets 25% of eligible investment up to ₹200 crore, and 10% above that. Homestays, heritage buildings, theme parks, caravans, films and events have their own rates and caps.',
      more: ['Gujarat tourism subsidy calculator', '/gujarat-tourism-subsidy-calculator'], p: 'cons' },
    { id: 'loan', t: 'biz', q: 'Can I get a business loan without collateral?', k: 'loan finance funding bank collateral cgtmse mudra term loan working capital cc od',
      a: 'Micro and small businesses can borrow up to ₹20 lakh without collateral, and much more with a CGTMSE guarantee (up to ₹10 crore). MUDRA loans go up to ₹20 lakh. Banks decide on your project report, financials and cash flow, which is where we help.',
      more: ['Collateral-free MSME loans', '/insights/collateral-free-msme-loans-cgtmse-mudra'], p: 'cons' },
    { id: 'setup', t: 'biz', q: 'Should I start a company, LLP or proprietorship?', k: 'start business company llp proprietorship partnership incorporation register private limited roc setup',
      a: 'A proprietorship is quickest but has unlimited liability. An LLP gives limited liability with lighter compliance. A private limited company suits you if you plan to raise equity or grow large, but has the most compliance. The right choice also depends on tax, so it\'s worth a short conversation first.',
      more: ['Company law and FEMA', '/consulting'], p: 'cons' },
    { id: 'cfo', t: 'biz', q: 'What is a virtual CFO?', k: 'virtual cfo finance head mis budgeting cash flow reporting accounts part time',
      a: 'A senior finance person on call, without a full-time salary: monthly MIS, cash-flow planning, budgets, bank relationships and board reporting. It suits growing businesses that have outgrown their accountant but don\'t yet need a full-time CFO.',
      more: ['Virtual CFO and consulting', '/consulting'], p: 'cons' },
    { id: 'ipo', t: 'biz', q: 'Can my company list on the SME exchange?', k: 'sme ipo listing bse nse emerge public issue',
      a: 'Companies with operating profit of at least ₹1 crore in two of the last three years can list on BSE SME or NSE Emerge, within the SME size limits. A typical SME IPO takes four to six months and costs roughly 8% to 15% of the amount raised.',
      more: ['SME IPO: steps, costs, eligibility', '/insights/sme-ipo-steps-costs-eligibility'], p: 'cons' },
    { id: 'udyam', t: 'biz', q: 'Should I register on Udyam as an MSME?', k: 'udyam msme registration micro small medium certificate 45 days payment',
      a: 'Yes, if you qualify. Udyam registration is free and online, and it is needed for most MSME benefits: state subsidies, collateral-free loans under CGTMSE, and protection against late payment. Buyers must pay a registered micro or small supplier within 45 days, or they lose the tax deduction for that expense.',
      p: 'cons' },
    { id: 'roc', t: 'biz', q: 'What annual filings does my company or LLP have?', k: 'roc annual filing aoc 4 mgt 7 agm llp form 11 form 8 mca company compliance director kyc',
      a: 'A private company holds its AGM by 30 September, files financial statements (AOC-4) within 30 days of it and the annual return (MGT-7) within 60 days. An LLP files Form 11 by 30 May and Form 8 by 30 October. Directors and partners also file KYC. Late fees run per day, so it adds up.',
      more: ['Compliance calendar', '/compliance-calendar'], p: 'cons' },
    { id: 'projreport', t: 'biz', q: 'Can you prepare a project report for a bank loan?', k: 'project report cma data dpr bank loan proposal projections feasibility',
      a: 'Yes. We prepare project reports and CMA data with projections the bank will test: capacity, costs, working capital, repayment and ratios. We also check which subsidies and interest schemes the project qualifies for, since they change the numbers.',
      more: ['Funding and incentive consulting', '/consulting'], p: 'cons' },
    { id: 'fema', t: 'biz', q: 'I want to invest abroad or take foreign funding', k: 'fema odi fdi foreign investment abroad overseas subsidiary rbi compliance ecb',
      a: 'Investing in a foreign company (ODI) or taking foreign investment (FDI) both need RBI reporting through your bank, within set time limits, and some sectors have caps or need approval. Missing a filing leads to late fees or compounding, so plan the route before the money moves.',
      more: ['Foreign exchange and FEMA', '/consulting'], p: 'cons' },
    { id: 'mgmt', t: 'biz', q: 'Do you help with strategy and growth?', k: 'management consulting strategy growth process sop operations pricing costing systems',
      a: 'Yes. Our management consulting practice works on strategy, costing and pricing, processes, systems and the people side of growing businesses, in India and the US.',
      more: ['Management consulting', '/management-consulting'], p: 'mgmt' },
    { id: 'audit', t: 'biz', q: 'Do you do audits?', k: 'audit statutory tax audit assurance company audit internal audit chartered accountant ca firm',
      a: 'Statutory, tax and other audits are carried out by R B Shah &amp; Associates, Chartered Accountants (FRN 157304W), the CA firm of the group. You can read about the firm on its own page.',
      more: ['R B Shah &amp; Associates', '/chartered-accountants'], p: 'none', nobook: true },

    // Apps, careers and the office
    { id: 'apps', t: 'more', q: 'Tell me about your software', k: 'software app apps taskhub taxtalk xpensr product platform task manager expense',
      a: '<b>TaskHub</b> is a task manager for CA and tax practices, <b>TaxTalk</b> files your income-tax return by conversation, and <b>XpensR</b> manages team expenses.',
      more: ['Our platforms', '/platforms'], p: 'apps' },
    { id: 'fees', t: 'more', q: 'What are your fees?', k: 'fee fees charges cost price how much pay quote',
      a: 'It depends on the work, so we quote after a short conversation and agree the fee before we start. For US returns, the fee estimator gives a range straight away.',
      more: ['US fee estimator', '/us-tax-quote'], p: 'none' },
    { id: 'office', t: 'more', q: 'Where is your office?', k: 'office address where location rajkot visit meet phone email contact number',
      a: '201, A Wing, The Imperial Heights, 150 Feet Ring Road, Rajkot 360005, Gujarat. Phone <a href="tel:+917383876074">+91 73838 76074</a>, email <a href="mailto:taxation@rbshah.co.in">taxation@rbshah.co.in</a>. We also meet by video call, wherever you are.',
      more: ['Contact us', '/contact'], p: 'none' },
    { id: 'jobs', t: 'more', q: 'Are you hiring?', k: 'job jobs career careers hiring vacancy articleship article internship work apply cv resume',
      a: 'We hire chartered accountants, semi-qualified staff, articled assistants and interns from time to time. Send your CV through the careers page.',
      more: ['Careers', '/careers'], p: 'jobs', nobook: true }
  ];

  var TOPICS = [['it', 'Income tax'], ['gst', 'GST'], ['nri', 'NRI and foreign income'], ['us', 'US tax'],
    ['biz', 'Business, funding and subsidies'], ['more', 'Software, fees, office, careers']];

  // ---------- UI ----------
  var KEY = 'rbs-chat', st = {};
  try { st = JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch (e) {}
  st.log = st.log || [];
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify({ log: st.log.slice(-40), open: st.open })); } catch (e) {} }

  var wa = d.body.hasAttribute('data-wa') && C.whatsapp;
  var root = d.createElement('div'); root.id = 'rbc';
  if (wa) root.className = 'rbc--wa';
  root.innerHTML =
    '<div class="rbc-hi" hidden><button type="button" class="rbc-hi__x" aria-label="Dismiss">&times;</button>' +
      '<b>Hello, I\'m RBGPT.</b> Any issue? Let RBGPT handle it. Ask me about tax, GST, NRI or US filing.</div>' +
    '<button class="rbc-fab" type="button" aria-expanded="false" aria-controls="rbc-box" aria-label="Chat with RBGPT">' +
      '<img src="' + face + '" alt="" width="56" height="56"><span><b>RBGPT</b><small>Any issue? Let RBGPT handle it.</small></span></button>' +
    '<section class="rbc-box" id="rbc-box" role="dialog" aria-label="RBGPT" hidden>' +
      '<header class="rbc-hd"><img class="rbc-av" src="' + face + '" alt="" width="44" height="44">' +
        '<div><b>RBGPT</b><small>RB Shah Group &middot; Rajkot &middot; Since 1990</small></div>' +
        '<button type="button" class="rbc-x" aria-label="Close RBGPT">&times;</button></header>' +
      '<div class="rbc-log" role="log" aria-live="polite"></div>' +
      '<form class="rbc-in" autocomplete="off"><label class="rbc-sr" for="rbc-q">Type your question</label>' +
        '<input id="rbc-q" type="text" maxlength="200" placeholder="Type a question, e.g. GST registration">' +
        '<button type="submit" aria-label="Send">&#10148;</button></form>' +
      '<p class="rbc-ft">General information only, not advice for your case. <a href="/policies#disclaimer">Disclaimer</a></p>' +
    '</section>';
  d.body.appendChild(root);
  if (d.querySelector('.bookbar')) d.body.classList.add('rbc-bookbar');

  var fab = root.querySelector('.rbc-fab'), box = root.querySelector('.rbc-box'), log = root.querySelector('.rbc-log'),
    form = root.querySelector('.rbc-in'), inp = root.querySelector('#rbc-q');

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var lastYou = null;
  function add(who, html, keep) {
    var m = d.createElement('div'); m.className = 'rbc-m rbc-m--' + who; m.innerHTML = html;
    log.appendChild(m);
    // Keep the start of a reply in view: scroll to the question that led to it, not to the very bottom.
    if (who === 'you') lastYou = m;
    log.scrollTop = lastYou && who === 'bot' ? lastYou.offsetTop - 8 : log.scrollHeight;
    if (keep !== false) { st.log.push([who, html]); save(); }
    return m;
  }

  function chips(list) { // list of [label, action]
    return '<div class="rbc-chips">' + list.map(function (c) {
      return '<button type="button" class="rbc-chip" data-a="' + esc(c[1]) + '">' + esc(c[0]) + '</button>';
    }).join('') + '</div>';
  }

  // Booking: the site's booking page if it exists, else the online calendar link, else the contact form.
  var bookHref = C.bookingUrl || '/contact#ct-name', bookExt = !!C.bookingUrl;
  if (w.fetch) fetch('/book-a-meeting', { method: 'HEAD' }).then(function (r) {
    if (r.ok && !r.redirected) { bookHref = '/book-a-meeting'; bookExt = false; relink(); }
  }).catch(function () {});
  function relink() {
    Array.prototype.forEach.call(root.querySelectorAll('a.rbc-book'), function (a) {
      a.href = bookHref; if (bookExt) { a.target = '_blank'; a.rel = 'noopener'; } else { a.removeAttribute('target'); }
    });
  }

  function contactHref(f, q) {
    return '/contact?about=' + encodeURIComponent(P[f ? f.p : 'none']) + '&q=' + encodeURIComponent(q || (f ? f.q : '')) + '#ct-name';
  }

  function waText(t) { return C.visit ? C.visit.waText(t) : t; } // adds the page and source lines (site.js)

  function ctas(f, q) {
    var h = '<div class="rbc-cta">';
    if (!(f && f.nobook)) h += '<a class="rbc-btn rbc-btn--go rbc-book" href="' + esc(bookHref) + '"' + (bookExt ? ' target="_blank" rel="noopener"' : '') + '>Book an appointment</a>';
    h += '<a class="rbc-btn" href="' + esc(contactHref(f, q)) + '">Send us a message</a>';
    if (wa) h += '<a class="rbc-btn" target="_blank" rel="noopener" href="https://wa.me/' + esc(C.whatsapp) + '?text=' +
      encodeURIComponent(waText('Hello, I have a question' + (f ? ': ' + f.q : (q ? ': ' + q : '.')))) + '">WhatsApp</a>';
    return h + '</div>';
  }

  function menu(intro) {
    add('bot', (intro || 'What would you like to know about?') + chips(TOPICS.map(function (t) { return [t[1], 't:' + t[0]]; }).concat([['Ask our team my own question', 'ask']])));
  }

  // A topic lists its questions eight at a time.
  function topic(id, page) {
    page = page || 0;
    var name = TOPICS.filter(function (t) { return t[0] === id; })[0];
    var qs = FAQ.filter(function (f) { return f.t === id; }), n = 8, part = qs.slice(page * n, page * n + n);
    var extra = (page * n + n < qs.length) ? [['More ' + (name ? name[1].split(',')[0].toLowerCase() : '') + ' questions', 't:' + id + ':' + (page + 1)]] : [];
    add('bot', (page ? 'More questions:' : 'Common questions on ' + esc(name ? name[1].toLowerCase() : 'this') + ':') +
      chips(part.map(function (f) { return [f.q, 'f:' + f.id]; }).concat(extra, [['Ask our team my own question', 'ask'], ['Back to topics', 'menu']])));
  }

  function answer(f) {
    var rel = FAQ.filter(function (x) { return x.t === f.t && x.id !== f.id; }).slice(0, 3);
    add('bot', '<p>' + f.a + '</p>' +
      (f.more ? '<p class="rbc-more"><a href="' + esc(f.more[1]) + '">' + f.more[0] + ' &rarr;</a></p>' : '') +
      '<p class="rbc-next">' + (f.nobook ? 'Need more?' : 'Every case is different. For advice on yours, talk to our team:') + '</p>' +
      ctas(f) + chips(rel.map(function (x) { return [x.q, 'f:' + x.id]; }).concat([['Ask our team my own question', 'ask'], ['Other topics', 'menu']])));
  }

  function other(q) {
    add('bot', '<p>I don\'t have a ready answer for that' + (q ? '' : ' here') + '. Send it to our team below and we will reply by email or phone, or book a time to talk.</p>');
    askForm(q);
  }

  // Visitor's own question: a short form inside the chat, sent to the office inbox by Web3Forms.
  var lastQ = '';
  function askForm(q) {
    q = q || lastQ || '';
    var id = 'rbc-f' + Date.now();
    add('bot', '<form class="rbc-ask" novalidate>' +
      '<p><b>Ask our team</b></p>' +
      '<label for="' + id + 'n">Your name</label><input id="' + id + 'n" name="name" required maxlength="80" autocomplete="name">' +
      '<label for="' + id + 'e">Email</label><input id="' + id + 'e" name="email" type="email" required maxlength="120" autocomplete="email">' +
      '<label for="' + id + 'p">Phone or WhatsApp (optional)</label><input id="' + id + 'p" name="phone" type="tel" maxlength="20" autocomplete="tel">' +
      '<label for="' + id + 'q">Your question</label><textarea id="' + id + 'q" name="question" required maxlength="1500" rows="4">' + esc(q) + '</textarea>' +
      '<div class="rbc-chk"><input id="' + id + 'k" type="checkbox" required><label for="' + id + 'k">I agree to RB Shah Group storing these details to reply to me.</label></div>' +
      '<div class="rbc-cap"></div>' +
      '<button type="submit" class="rbc-btn rbc-btn--go">Send my question</button><p class="rbc-fm" role="status"></p></form>' +
      ctas(null, q).replace(/<a class="rbc-btn" href="\/contact[^>]*>Send us a message<\/a>/, ''), false);
    var f = log.lastChild.querySelector('form');
    if (C.web3formsKey && C.hcaptcha) captcha(f.querySelector('.rbc-cap'));
    var first = f.querySelector(q ? 'input' : 'textarea'); if (first) try { first.focus({ preventScroll: true }); } catch (e) {}
  }

  var HC_KEY = '50b2fe65-b00b-4b9e-ad62-3ba471098be2'; // Web3Forms' public hCaptcha site key
  function captcha(el) {
    function go() { try { el.setAttribute('data-wid', w.hcaptcha.render(el, { sitekey: HC_KEY, size: 'compact' })); } catch (e) {} }
    if (w.hcaptcha && w.hcaptcha.render) return go();
    w.rbcHc = go;
    if (!d.getElementById('rbc-hc')) {
      var sc = d.createElement('script'); sc.id = 'rbc-hc'; sc.async = true; sc.src = 'https://js.hcaptcha.com/1/api.js?render=explicit&onload=rbcHc';
      d.head.appendChild(sc);
    }
  }

  function sendAsk(f) {
    var m = f.querySelector('.rbc-fm'), btn = f.querySelector('button[type=submit]');
    function say(t) { m.textContent = t; }
    var bad = Array.prototype.filter.call(f.querySelectorAll('[required]'), function (x) { return x.type === 'checkbox' ? !x.checked : !x.value.trim() || (x.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x.value)); });
    if (bad.length) { say(bad[0].type === 'checkbox' ? 'Please tick the box so we can reply.' : 'Please fill in your name, a valid email and your question.'); bad[0].focus(); return; }
    if (!C.web3formsKey) { say('This form is not connected yet. Please email taxation@rbshah.co.in.'); return; }
    var fd = new FormData();
    fd.append('access_key', C.web3formsKey);
    fd.append('subject', 'Chat question from ' + f.elements['name'].value.trim() + ' – rbshah.co.in');
    fd.append('from_name', 'rbshah.co.in help chat');
    fd.append('name', f.elements['name'].value.trim()); fd.append('email', f.elements['email'].value.trim());
    fd.append('phone', f.elements['phone'].value.trim()); fd.append('message', f.elements['question'].value.trim());
    if (C.visit) C.visit.addTo(fd); else fd.append('page', location.pathname);
    fd.append('chat_so_far', st.log.filter(function (x) { return x[0] === 'you'; }).map(function (x) { return x[1].replace(/<[^>]+>/g, ''); }).slice(-8).join(' | '));
    fd.append('botcheck', '');
    if (C.hcaptcha && w.hcaptcha) {
      var cap = f.querySelector('.rbc-cap'), wid = cap && cap.getAttribute('data-wid'), tok = '';
      try { tok = w.hcaptcha.getResponse(wid || undefined); } catch (e) {}
      if (!tok) { say('Please tick the "I am human" box.'); return; }
      fd.append('h-captcha-response', tok);
    }
    btn.disabled = true; say('Sending…');
    fetch('https://api.web3forms.com/submit', { method: 'POST', body: fd }).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.success) {
        var q = f.elements['question'].value.trim();
        f.parentNode.removeChild(f);
        add('you', esc(q));
        add('bot', '<p>Thank you. Your question has reached our team, and we will reply by email' + (fd.get('phone') ? ' or phone' : '') + '.</p>' + chips([['Back to topics', 'menu']]));
      } else { say('Sorry, that did not go through' + (j && j.message ? ': ' + j.message : '') + '. Please email taxation@rbshah.co.in.'); btn.disabled = false; }
    }).catch(function () { say('Sorry, that did not go through. Please email taxation@rbshah.co.in.'); btn.disabled = false; });
  }

  // Free text: score each answer by keyword and question-word overlap.
  var STOP = ' a an the i my me we our you your is are am do does did to of in on for and or it its be can how what when where which who why with at by from this that there have has need about tell please want get should will would tax taxes taxed income ';
  function words(s) { return s.toLowerCase().replace(/[^a-z0-9.₹ ]+/g, ' ').split(/\s+/).filter(function (x) { return x && STOP.indexOf(' ' + x + ' ') < 0; }); }
  function search(q) {
    var ws = words(q);
    return FAQ.map(function (f) {
      var kw = ' ' + f.k + ' ', qq = ' ' + words(f.q).join(' ') + ' ', s = 0, hit = 0;
      ws.forEach(function (x) {
        var h = 0;
        if (kw.indexOf(' ' + x + ' ') >= 0) h = 3;
        else if (x.length > 3 && kw.indexOf(' ' + x.slice(0, -1)) >= 0) h = 2; // plurals and close forms
        if (qq.indexOf(' ' + x + ' ') >= 0) h += 1;
        if (h) hit++;
        s += h;
      });
      return [s, f, ws.length ? hit / ws.length : 0];
    }).filter(function (r) { return r[0] >= 3; }).sort(function (a, b) { return b[0] - a[0]; });
  }

  function ask(q) {
    q = q.trim(); if (!q) return;
    add('you', esc(q)); lastQ = q;
    if (/^(hi|hello|hey|namaste|good (morning|afternoon|evening))\b/i.test(q) && q.split(/\s+/).length < 4) { menu('Hello. Pick a topic, or type your question.'); return; }
    if (/\b(book|appointment|meeting|call me|callback|speak|talk to|human|person|someone)\b/i.test(q)) {
      add('bot', '<p>Happy to put you in touch with the team.</p>' + ctas(null, q)); return;
    }
    var r = search(q);
    if (!r.length) { other(q); return; }
    // A weak match (most of the words unexplained): offer the nearest answers and the team, not a confident answer.
    if (r[0][2] < 0.5 && words(q).length >= 3) {
      add('bot', '<p>I\'m not sure I have the right answer for that. Is it one of these? If not, send your question to our team.</p>' +
        chips(r.slice(0, 3).map(function (x) { return [x[1].q, 'f:' + x[1].id]; }).concat([['Ask our team my own question', 'ask']])));
      return;
    }
    answer(r[0][1]);
    var also = r.slice(1, 3).filter(function (x) { return x[0] >= r[0][0] - 2; });
    if (also.length) add('bot', 'Related:' + chips(also.map(function (x) { return [x[1].q, 'f:' + x[1].id]; })));
  }

  function act(a, label) {
    if (label) add('you', esc(label));
    if (a === 'menu') return menu();
    if (a === 'other') return other('');
    if (a === 'ask') return askForm('');
    if (a.indexOf('t:') === 0) { var tp = a.slice(2).split(':'); return topic(tp[0], +tp[1] || 0); }
    if (a.indexOf('f:') === 0) {
      var f = FAQ.filter(function (x) { return x.id === a.slice(2); })[0];
      if (f) answer(f);
    }
  }

  function open(on) {
    st.open = on; save();
    box.hidden = !on; fab.setAttribute('aria-expanded', on ? 'true' : 'false'); root.classList.toggle('is-open', on);
    if (on) {
      if (!log.childNodes.length) {
        if (st.log.length) { st.log.forEach(function (m) { add(m[0], m[1], false); }); lastYou = null; }
        else menu('Hello, I\'m <b>RBGPT</b> from RB Shah Group. Any issue? Let RBGPT handle it. I can answer common questions on tax, GST, NRI and US filings, funding and subsidies, and put you in touch with the right person. What is it about?');
      }
      if (!lastYou) log.scrollTop = log.scrollHeight;
      if (w.matchMedia && !w.matchMedia('(max-width:600px)').matches) inp.focus(); else box.focus();
    } else fab.focus();
  }

  // A one-time hello from RBGPT, a few seconds after the first page of a visit.
  var hi = root.querySelector('.rbc-hi');
  function hideHi() { hi.hidden = true; try { sessionStorage.setItem('rbs-chat-hi', '1'); } catch (e) {} }
  var seen = false; try { seen = !!sessionStorage.getItem('rbs-chat-hi'); } catch (e) {}
  if (!seen && !st.log.length && !st.open) setTimeout(function () { if (box.hidden) { hi.hidden = false; setTimeout(hideHi, 12000); } }, 4000);
  hi.addEventListener('click', function (e) { hideHi(); if (!(e.target.classList && e.target.classList.contains('rbc-hi__x'))) open(true); });

  box.tabIndex = -1;
  fab.addEventListener('click', function () { hideHi(); open(box.hidden); });
  root.querySelector('.rbc-x').addEventListener('click', function () { open(false); });
  box.addEventListener('keydown', function (e) { if (e.key === 'Escape') open(false); });
  form.addEventListener('submit', function (e) { e.preventDefault(); var q = inp.value; inp.value = ''; ask(q); });
  log.addEventListener('submit', function (e) {
    if (e.target.classList && e.target.classList.contains('rbc-ask')) { e.preventDefault(); sendAsk(e.target); }
  });
  log.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.rbc-chip');
    if (b) act(b.getAttribute('data-a'), b.textContent);
  });
  if (st.open && !(w.matchMedia && w.matchMedia('(max-width:600px)').matches)) open(true);

  // On /contact, fill the form from a chat hand-over (?about=...&q=...).
  var ps = new URLSearchParams(location.search), sel = d.getElementById('ct-area'), msg = d.getElementById('ct-msg');
  if (ps.get('about') && sel) Array.prototype.forEach.call(sel.options, function (o) { if (o.text === ps.get('about')) sel.value = o.value || o.text; });
  if (ps.get('q') && msg && !msg.value) msg.value = 'My question: ' + ps.get('q').slice(0, 300) + '\n\n';
})();
