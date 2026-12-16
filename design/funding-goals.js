(() => {
  const byId = id => document.getElementById(id);
  const euro = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" });
  const wholeEuro = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
  const currency = cents => euro.format(cents / 100);

  // Demo prices in cents. The original deposit is credited against either price.
  const unit = 3980;
  const moldedUnit = 3480;
  const saving = unit - moldedUnit;
  const deposit = Math.round(unit * 0.20);
  const minimum = 300;
  const progress = byId("shop-progress");
  const limit = progress.max;
  const order = byId("shop-order-form");
  const quantity = byId("shop-quantity");
  const minus = byId("shop-minus");
  const plus = byId("shop-plus");
  const receipt = byId("shop-receipt");
  const submit = byId("shop-preorder");
  const monthEnd = byId("shop-end-demo");
  const terms = byId("shop-terms");
  byId("shop-notice-button").onclick = () => byId("shop-notice").showModal();
  byId("shop-terms-link").onclick = () => terms.showModal();
  let count = 0;
  let monthOver = false;

  progress.parentElement.style.setProperty("--print-start", (100 * minimum / limit) + "%");
  byId("shop-print-price").textContent = currency(unit) + " per box";
  byId("shop-mass-price").textContent = "Target " + currency(moldedUnit) + " · Save " +
    money(saving) + " (" + (100 * saving / unit).toFixed(1) + "%)";
  byId("shop-discount-terms").textContent = "At 1,000 preorders, everyone saves " + money(saving) +
    " per box. The balance drops from " + currency(unit - deposit) + " to " + currency(moldedUnit - deposit) + ".";

  function quote() {
    const closed = order.hidden;
    const n = closed ? count : quantity.valueAsNumber;
    const valid = closed || quantity.validity.valid;
    minus.disabled = !valid || n <= 1;
    plus.disabled = valid && n >= limit - count;
    // Include the discount in the preview when this order fills the campaign.
    const molded = valid && (closed ? count : count + n) === limit;
    const price = molded ? moldedUnit : unit;
    byId("shop-price-label").textContent = valid && n !== 1 ? n.toLocaleString("en-GB") + " boxes × " + currency(price) : "per box";
    byId("shop-price").textContent = valid ? currency(price * n) : "—";
    byId("shop-deposit-label").textContent = molded ? "Deposit" : "20% deposit";
    byId("shop-deposit").textContent = valid ? currency(deposit * n) : "—";
    byId("shop-balance").textContent = valid ? currency((price - deposit) * n) : "—";
    submit.textContent = valid ? "Try preorder · " + currency(deposit * n) : "Try preorder";
  }

  function showGoal(id, reached, unlocked) {
    const goal = byId(id);
    const label = goal.querySelector("p");
    if (!label.dataset.initial) label.dataset.initial = label.textContent;
    goal.classList.toggle("reached", reached);
    label.textContent = reached ? unlocked : label.dataset.initial;
  }

  function showCampaign() {
    const full = count >= limit;
    const closed = full || monthOver;
    const printed = count >= minimum;
    const total = count.toLocaleString("en-GB");
    progress.value = count;
    byId("shop-count").textContent = total + " of 1,000 demo preorders";
    showGoal("shop-print", printed, "Homemade 3D Printing unlocked");
    showGoal("shop-mass", full, "Plastic injection molding unlocked");
    monthEnd.hidden = order.hidden = closed;
    receipt.hidden = !closed && !count;
    quantity.max = String(limit - count);
    quantity.value = "1";
    quote();
    if (closed && !printed) byId("shop-balance").textContent = currency(0);
    const message = receipt.querySelector("p");
    const paid = currency(deposit * count);
    if (full) {
      message.textContent = "Injection molding unlocked! Everyone saves " + money(saving) +
        " per box, leaving " + currency(moldedUnit - deposit) + " to pay on each.";
    } else if (closed && !printed) {
      message.textContent = "Fewer than " + minimum + " preorders. All orders cancelled. Full refund of " + paid + ".";
    } else if (closed) {
      message.textContent = "Homemade 3D Printing unlocked! Estimated delivery in 1–3 months.";
    } else if (count) {
      message.textContent = (printed
        ? (limit - count) + " more to unlock injection molding and save " + money(saving) + " per box."
        : (minimum - count) + " more to unlock Homemade 3D Printing.") + " Demo deposits total " + paid + ".";
    } else {
      message.textContent = "";
    }
  }

  minus.addEventListener("click", () => { quantity.stepDown(); quote(); });
  plus.addEventListener("click", () => {
    if (quantity.validity.valid) quantity.stepUp();
    else quantity.value = "1";
    quote();
  });
  quantity.addEventListener("input", quote);
  order.addEventListener("submit", event => {
    event.preventDefault();
    if (monthOver || !quantity.validity.valid || count + quantity.valueAsNumber > limit) return;
    count += quantity.valueAsNumber;
    showCampaign();
    if (order.hidden) byId("shop-reset").focus({preventScroll:true});
  });
  monthEnd.addEventListener("click", () => {
    terms.close();
    monthOver = true;
    showCampaign();
    byId("shop-reset").focus();
  });
  byId("shop-reset").addEventListener("click", () => {
    count = 0;
    monthOver = false;
    showCampaign();
    quantity.focus();
  });
  showCampaign();

  function money(cents) {
    return (cents % 100 ? euro : wholeEuro).format(cents / 100);
  }
})();
