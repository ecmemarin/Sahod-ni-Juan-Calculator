"use strict";

const MAX_AMOUNT = 1e9;
const BONUS_CAP = 90000;
const PAGIBIG_CAP = 200;

// BIR monthly withholding table (TRAIN, 2023 onwards), highest bracket first.
const TAX_BRACKETS = [
  { over: 666667, base: 183541.8, rate: 0.35 },
  { over: 166667, base: 33541.8, rate: 0.3 },
  { over: 66667, base: 8541.8, rate: 0.25 },
  { over: 33333, base: 1875, rate: 0.2 },
  { over: 20833, base: 0, rate: 0.15 },
];

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

function computeSSS(salary) {
  if (salary <= 0) return { msc: 0, regular: 0, wisp: 0, total: 0 };
  // Official brackets are centred on each MSC, e.g. 5,250–5,749.99 → 5,500.
  const msc = Math.min(35000, Math.max(5000, Math.floor((salary + 250) / 500) * 500));
  const regular = round2(Math.min(msc, 20000) * 0.05);
  const wisp = round2(Math.max(0, msc - 20000) * 0.05);
  return { msc, regular, wisp, total: round2(regular + wisp) };
}

function computePhilHealth(salary) {
  if (salary <= 0) return 0;
  return round2(Math.min(100000, Math.max(10000, salary)) * 0.025);
}

function computePagIbig(salary, mode, custom) {
  if (salary <= 0) return 0;
  return mode === "custom" ? round2(custom) : round2(Math.min(salary * 0.02, PAGIBIG_CAP));
}

function computeTax(taxable) {
  const b = TAX_BRACKETS.find((x) => taxable > x.over);
  return b ? round2(b.base + (taxable - b.over) * b.rate) : 0;
}

// Returns [1st, 2nd] whose sum is exactly the monthly amount.
function split(amount, secondOnly) {
  if (secondOnly) return [0, amount];
  const first = round2(amount / 2);
  return [first, round2(amount - first)];
}

function computePayroll({ salary, schedule, pagibigMode, pagibigCustom, deMinimis, bonuses }) {
  const sss = computeSSS(salary);
  const philhealth = computePhilHealth(salary);
  const pagibig = computePagIbig(salary, pagibigMode, pagibigCustom);
  const taxable = round2(Math.max(0, salary - sss.total - philhealth - pagibig));
  const tax = computeTax(taxable);
  const secondOnly = schedule === "second";

  // [monthly, 1st cut-off, 2nd cut-off]
  const row = (amount, deferred) => [amount, ...split(amount, deferred)];
  const basic = row(salary, false);
  const allowance = row(deMinimis, false);
  const sssRegular = row(sss.regular, secondOnly);
  const sssWisp = row(sss.wisp, secondOnly);
  const ph = row(philhealth, secondOnly);
  const hdmf = row(pagibig, secondOnly);
  const wtax = row(tax, secondOnly);
  const combine = (fn) => [0, 1, 2].map((i) => round2(fn(i)));
  const gross = combine((i) => basic[i] + allowance[i]);
  const deductions = combine((i) => sssRegular[i] + sssWisp[i] + ph[i] + hdmf[i] + wtax[i]);
  const net = combine((i) => gross[i] - deductions[i]);

  const thirteenth = salary;
  const bonusTotal = round2(thirteenth + bonuses);

  return {
    sss,
    rows: {
      basic, allowance, gross, sssRegular, sssWisp,
      philhealth: ph, pagibig: hdmf, taxable: row(taxable, secondOnly),
      tax: wtax, deductions, net,
    },
    bonus: {
      thirteenth,
      total: bonusTotal,
      room: round2(Math.max(0, BONUS_CAP - bonusTotal)),
      excess: round2(Math.max(0, bonusTotal - BONUS_CAP)),
    },
  };
}

function parseAmount(raw, badInput = false) {
  const text = String(raw).trim();
  if (badInput) return { value: 0, error: "Enter a valid number." };
  if (text === "") return { value: 0, error: "" };
  const n = Number(text);
  if (!Number.isFinite(n)) return { value: 0, error: "Enter a valid number." };
  if (n < 0) return { value: 0, error: "Amount cannot be negative. Using ₱0." };
  if (n > MAX_AMOUNT) return { value: MAX_AMOUNT, error: "Amount is too large. Using ₱1,000,000,000." };
  return { value: n, error: "" };
}

function init() {
  const form = document.getElementById("calculator");
  if (!form) return;

  const peso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
  const money = (n) => peso.format(n);
  const $ = (id) => document.getElementById(id);

  const TABLE_ROWS = [
    ["basic", "Basic salary"],
    ["allowance", "De minimis (non-taxable)"],
    ["gross", "Gross pay", "subtotal"],
    ["sssRegular", "SSS (regular)"],
    ["sssWisp", "SSS WISP (MSC above ₱20,000)"],
    ["philhealth", "PhilHealth"],
    ["pagibig", "Pag-IBIG"],
    ["tax", "Withholding tax"],
    ["deductions", "Total deductions", "subtotal"],
    ["net", "Net pay", "total"],
  ];

  function readAmount(id) {
    const input = $(id);
    const result = parseAmount(input.value, input.validity.badInput);
    $(`${id}-error`).textContent = result.error;
    input.setAttribute("aria-invalid", String(Boolean(result.error)));
    return result.value;
  }

  function render() {
    const pagibigMode = form.elements.pagibigMode.value;
    const custom = pagibigMode === "custom";
    $("custom-pagibig-field").hidden = !custom;

    const result = computePayroll({
      salary: readAmount("salary"),
      schedule: form.elements.schedule.value,
      pagibigMode,
      pagibigCustom: custom ? readAmount("pagibig-custom") : 0,
      deMinimis: readAmount("de-minimis"),
      bonuses: readAmount("bonuses"),
    });
    const { rows, sss, bonus } = result;

    $("kpi-first").textContent = money(rows.net[1]);
    $("kpi-second").textContent = money(rows.net[2]);
    $("kpi-gross").textContent = money(rows.gross[0]);
    $("kpi-net").textContent = money(rows.net[0]);

    $("breakdown-body").replaceChildren(
      ...TABLE_ROWS.map(([key, label, cls]) => {
        const tr = document.createElement("tr");
        if (cls) tr.className = cls;
        const th = document.createElement("th");
        th.scope = "row";
        th.textContent = label;
        tr.append(th);
        for (const value of rows[key]) {
          const td = document.createElement("td");
          td.textContent = money(value);
          tr.append(td);
        }
        return tr;
      })
    );

    $("table-note").textContent =
      `SSS Monthly Salary Credit: ${money(sss.msc)}. ` +
      `Monthly taxable income: ${money(rows.taxable[0])}.`;
    $("warning").hidden = !rows.net.some((n) => n < 0);

    const bar = $("bonus-bar");
    bar.value = Math.min(bonus.total, BONUS_CAP);
    bar.classList.toggle("over", bonus.excess > 0);
    $("bonus-total").textContent =
      `${money(bonus.total)} of ${money(BONUS_CAP)} ` +
      `(13th month ${money(bonus.thirteenth)} + other bonuses)`;
    $("bonus-status").textContent = bonus.excess > 0
      ? `${money(bonus.excess)} over the cap — this excess is taxable.`
      : `${money(bonus.room)} of tax-exempt room remaining.`;
  }

  form.addEventListener("input", render);
  form.addEventListener("submit", (e) => e.preventDefault());
  form.addEventListener("reset", () => setTimeout(render));
  render();
}

if (typeof document !== "undefined") init();
if (typeof module !== "undefined") {
  module.exports = { computeSSS, computePhilHealth, computePagIbig, computeTax, computePayroll, parseAmount };
}
