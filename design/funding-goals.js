(() => {
  const section = document.getElementById("contact-donate");
  const status = document.getElementById("funding-status");
  const breakdown = document.getElementById("funding-breakdown");
  const meter = document.getElementById("funding-meter");
  const timeZone = "Europe/Berlin";
  const monthFormat = new Intl.DateTimeFormat("en-GB", { timeZone, month: "long", year: "numeric" });
  const monthFields = new Intl.DateTimeFormat("en-GB", { timeZone, year: "numeric", month: "2-digit" });
  const dateFormat = new Intl.DateTimeFormat("en-GB", { timeZone, dateStyle: "long", timeStyle: "short" });
  const euro = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" });
  const wholeEuro = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
  let refreshing = false;

  function monthKey(date) {
    const parts = monthFields.formatToParts(date);
    return parts.find(part => part.type === "year").value + "-" + parts.find(part => part.type === "month").value;
  }

  function money(cents) {
    return (cents % 100 ? euro : wholeEuro).format(cents / 100);
  }

  function validCents(value) {
    return Number.isSafeInteger(value) && value >= 0;
  }

  function setProgress(bar, percentage, amount, description) {
    bar.value = Math.min(amount, bar.max);
    bar.setAttribute("aria-valuetext", description);
    const tenths = Math.floor(bar.value * 1000 / bar.max);
    percentage.textContent = amount > 0 && tenths === 0 ? "<0.1%" : (tenths / 10) + "%";
  }

  function showVoucherSales(sold) {
    const bar = document.getElementById("voucher-meter");
    if (!Number.isSafeInteger(sold) || sold < 0 || sold > bar.max) return;
    const price = Number(bar.dataset.priceCents);
    const count = sold.toLocaleString("en-GB") + " of " + bar.max.toLocaleString("en-GB") + " vouchers sold";
    document.getElementById("voucher-count").textContent = count;
    document.getElementById("voucher-raised").textContent = money(sold * price) + " of " + money(bar.max * price);
    setProgress(bar, document.getElementById("voucher-percent"), sold, count);
  }

  function isCurrent(data, now, saved) {
    if (data?.status !== (saved ? "snapshot" : "live")) return false;
    const asOf = saved ? new Date(data.asOf) : now;
    if (saved && (typeof data.asOf !== "string" || !Number.isFinite(asOf.getTime())
        || asOf > now || monthKey(asOf) !== data.month)) return false;
    return data.currency === "EUR" && data.month === monthKey(now)
      && data.timezone === timeZone && typeof data.trackingSince === "string"
      && Number.isFinite(Date.parse(data.trackingSince)) && Date.parse(data.trackingSince) <= asOf.getTime()
      && validCents(data.oneTimeCents) && validCents(data.membershipCents)
      && validCents(data.oneTimeCents + data.membershipCents)
      && data.totalCents === data.oneTimeCents + data.membershipCents
      && Array.isArray(data.otherCurrencies)
      && data.otherCurrencies.every(item => /^[A-Z]{3}$/.test(item?.currency)
        && /^\d+\.\d{2,4}$/.test(item.oneTimeAmount) && /^\d+\.\d{2,4}$/.test(item.membershipAmount));
  }

  async function getJSON(url) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(url, { cache: "no-store", credentials: "omit", signal: controller.signal });
      if (!response.ok) return null;
      return await response.json();
    } finally {
      clearTimeout(timeout);
    }
  }

  function show(data, saved, now) {
    const month = monthFormat.format(now);
    if (!isCurrent(data, now, saved)) {
      breakdown.hidden = true;
      status.textContent = "Payment totals for " + month + " are unavailable.";
      return;
    }
    const trackedSince = new Date(data.trackingSince);
    const coverage = document.getElementById("funding-coverage");
    const currencies = document.getElementById("funding-currencies");
    document.getElementById("funding-tips").textContent = money(data.oneTimeCents);
    document.getElementById("funding-memberships").textContent = money(data.membershipCents);
    setProgress(meter, document.getElementById("funding-percent"), data.totalCents, money(data.totalCents) + " of €3,200");
    const fullMonth = monthKey(new Date(trackedSince.getTime() - 1)) !== data.month;
    coverage.hidden = saved || fullMonth;
    coverage.textContent = coverage.hidden ? "" : "Tracking began on " + dateFormat.format(trackedSince) + " (Berlin time).";
    const notes = data.otherCurrencies.map(item => "The euro total excludes " + item.oneTimeAmount + " " + item.currency
      + " in tips and " + item.membershipAmount + " " + item.currency + " in memberships awaiting conversion.");
    if (data.includesConvertedCurrency) notes.unshift("Converted payments use European Central Bank reference rates.");
    currencies.hidden = notes.length === 0;
    currencies.textContent = notes.join(" ");
    status.textContent = saved
      ? money(data.totalCents) + " recorded through " + dateFormat.format(new Date(data.asOf)) + " (Berlin time)."
      : money(data.totalCents) + " tracked for " + month + ".";
    breakdown.hidden = false;
  }

  async function refresh() {
    if (refreshing || document.hidden || location.hash !== "#" + section.id) return;
    refreshing = true;
    try {
      const snapshot = await getJSON("funding-progress.json");
      showVoucherSales(snapshot?.voucherUnitsSold);
      let live = null;
      if (snapshot?.endpoint) {
        if (breakdown.hidden) show(snapshot, true, new Date());
        try {
          const endpoint = new URL(snapshot.endpoint, document.baseURI);
          if (endpoint.protocol === "https:" || endpoint.origin === location.origin) live = await getJSON(endpoint);
        } catch { /* A verified local snapshot can still be displayed. */ }
      }
      const now = new Date();
      if (isCurrent(live, now, false)) show(live, false, now);
      else show(snapshot, true, now);
    } catch {
      show(null, false, new Date());
    } finally {
      refreshing = false;
    }
  }

  window.addEventListener("hashchange", refresh);
  document.addEventListener("visibilitychange", refresh);
  window.setInterval(refresh, 60000);
  refresh();
})();
