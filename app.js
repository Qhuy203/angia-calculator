const $ = (id) => document.getElementById(id);

const ids = [
  'target', 'term-years', 'initial-contribution',
  'savings-share', 'investment-share', 'investment-plan',
  'monthly-contribution', 'contribution-months', 'rate-1m', 'rate-6m',
  'rate-1y', 'rate-2y', 'rate-3y', 'rate-4y', 'rate-5y', 'rate-6y',
  'rate-7y', 'rate-8y', 'rate-9y', 'rate-10y', 'investment-rate', 'rate-date'
];

const number = (id) => {
  const value = Number($(id).value);
  return Number.isFinite(value) ? value : 0;
};

const formatMoney = (value) => `${Math.round(value).toLocaleString('vi-VN')} ₫`;

const formatPercent = (value) => {
  const rounded = Math.round(value * 100) / 100;
  return `${Number.isInteger(rounded) ? rounded : rounded.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}%`;
};

function savingsRateForMonths(months, rates) {
  if (months >= 12) {
    const tenorYears = Math.min(10, Math.max(1, Math.floor(months / 12)));
    return rates.year[tenorYears];
  }
  if (months >= 6) return rates.sixMonths;
  return rates.oneMonth;
}

function readRates() {
  return {
    oneMonth: number('rate-1m'),
    sixMonths: number('rate-6m'),
    year: {
      1: number('rate-1y'),
      2: number('rate-2y'),
      3: number('rate-3y'),
      4: number('rate-4y'),
      5: number('rate-5y'),
      6: number('rate-6y'),
      7: number('rate-7y'),
      8: number('rate-8y'),
      9: number('rate-9y'),
      10: number('rate-10y')
    },
    investment: number('investment-rate')
  };
}

function setText(id, value) {
  $(id).textContent = value;
}

function showError(message = '') {
  const element = $('error-message');
  element.textContent = message;
  element.hidden = !message;
}

function render() {
  const target = number('target') * 1_000_000;
  const rawYears = number('term-years');
  const years = Math.round(rawYears);
  const termMonths = years * 12;
  const initial = number('initial-contribution') * 1_000_000;
  const monthly = number('monthly-contribution') * 1_000_000;
  const rawContributionMonths = number('contribution-months');
  const contributionMonths = Math.round(rawContributionMonths);
  const savingsShare = number('savings-share');
  const investmentShare = number('investment-share');
  const rates = readRates();

  setText('savings-share-out', formatPercent(savingsShare));
  setText('investment-share-out', formatPercent(investmentShare));

  const invalidRate = [rates.oneMonth, rates.sixMonths, ...Object.values(rates.year), rates.investment].some((rate) => rate < 0);
  let message = '';
  if (!Number.isInteger(rawYears) || years < 1 || years > 10) message = 'Thời gian tích lũy cần là số nguyên từ 1 đến 10 năm.';
  else if (!Number.isInteger(rawContributionMonths)) message = 'Số tháng góp thêm cần là số nguyên.';
  else if (contributionMonths < 0) message = 'Số tháng góp thêm không thể âm.';
  else if (contributionMonths > termMonths) message = 'Số tháng góp thêm không thể dài hơn kỳ hạn tích lũy.';
  else if (initial < 5_000_000) message = 'Số tiền tham gia lần đầu tối thiểu là 5 triệu đồng.';
  else if (monthly < 1_000_000) message = 'Số tiền góp thêm mỗi tháng tối thiểu là 1 triệu đồng.';
  else if (target < 0) message = 'Số tiền mục tiêu không thể là số âm.';
  else if (savingsShare < 0 || investmentShare < 0 || savingsShare > 100 || investmentShare > 100) message = 'Tỷ lệ phân bổ cần nằm trong khoảng 0–100%.';
  else if (Math.abs(savingsShare + investmentShare - 100) > 0.001) message = 'Tỷ lệ tiết kiệm và đầu tư cần cộng lại bằng 100%.';
  else if (invalidRate) message = 'Lãi suất không thể là số âm.';

  showError(message);
  if (message) {
    ['maturity-total', 'interest-after-settlement', 'interest-amount-after-settlement', 'savings-principal', 'savings-interest', 'investment-principal', 'investment-interest', 'total-principal', 'target-comparison'].forEach((id) => setText(id, '—'));
    setText('maturity-subtitle', 'Vui lòng kiểm tra lại thông tin');
    return;
  }

  const savingFraction = savingsShare / 100;
  const investingFraction = investmentShare / 100;
  const savingsInitial = initial * savingFraction;
  const investmentInitial = initial * investingFraction;
  const savingsMonthly = monthly * savingFraction;
  const investmentMonthly = monthly * investingFraction;

  const savingsPrincipal = savingsInitial + savingsMonthly * contributionMonths;
  const investmentPrincipal = investmentInitial + investmentMonthly * contributionMonths;
  const totalPrincipal = savingsPrincipal + investmentPrincipal;

  const initialSavingsRate = savingsRateForMonths(termMonths, rates);
  let savingsInterest = savingsInitial * (initialSavingsRate / 100) * (termMonths / 12);
  let investmentInterest = investmentInitial * (rates.investment / 100) * (termMonths / 12);

  for (let month = 1; month <= contributionMonths; month += 1) {
    const monthsToMaturity = termMonths - month;
    const savingsRate = savingsRateForMonths(monthsToMaturity, rates);
    savingsInterest += savingsMonthly * (savingsRate / 100) * (monthsToMaturity / 12);
    investmentInterest += investmentMonthly * (rates.investment / 100) * (monthsToMaturity / 12);
  }

  const totalInterest = savingsInterest + investmentInterest;
  const maturityTotal = totalPrincipal + totalInterest;
  const difference = totalPrincipal - target;

  setText('maturity-total', formatMoney(maturityTotal));
  setText('maturity-subtitle', `Sau ${years} năm · góp thêm ${contributionMonths} tháng`);
  setText('interest-after-settlement', formatPercent((totalInterest / initial) * 100));
  setText('interest-amount-after-settlement', `Tổng lãi ${formatMoney(totalInterest)} · trên ${formatMoney(initial)} góp ban đầu`);
  setText('savings-principal', formatMoney(savingsPrincipal));
  setText('savings-interest', formatMoney(savingsInterest));
  setText('investment-principal', formatMoney(investmentPrincipal));
  setText('investment-interest', formatMoney(investmentInterest));
  setText('total-principal', formatMoney(totalPrincipal));

  const targetStatus = $('target-status');
  targetStatus.classList.remove('is-short', 'is-over');
  if (target <= 0) {
    setText('target-comparison', 'Chưa nhập mục tiêu');
  } else if (Math.abs(difference) < 0.5) {
    setText('target-comparison', `Đạt mục tiêu ${formatMoney(target)}`);
  } else if (difference < 0) {
    targetStatus.classList.add('is-short');
    setText('target-comparison', `Thiếu ${formatMoney(Math.abs(difference))} so với mục tiêu`);
  } else {
    targetStatus.classList.add('is-over');
    setText('target-comparison', `Vượt ${formatMoney(difference)} so với mục tiêu`);
  }
}

ids.filter((id) => id !== 'savings-share' && id !== 'investment-share').forEach((id) => $(id).addEventListener('input', render));
$('investment-plan').addEventListener('change', render);

$('savings-share').addEventListener('input', () => {
  const savingsShare = number('savings-share');
  if (savingsShare >= 0 && savingsShare <= 100) {
    $('investment-share').value = String(100 - savingsShare);
  }
  render();
});

$('investment-share').addEventListener('input', () => {
  const investmentShare = number('investment-share');
  if (investmentShare >= 0 && investmentShare <= 100) {
    $('savings-share').value = String(100 - investmentShare);
  }
  render();
});

$('reset-button').addEventListener('click', () => window.location.reload());

render();
