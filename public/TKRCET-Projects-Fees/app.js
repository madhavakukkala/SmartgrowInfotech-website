(function () {
  var C = window.CONFIG, $ = function (id) { return document.getElementById(id); };
  document.title = C.pageTitle;
  $("biz").textContent = "OFFICIAL PAYMENT PAGE";
  $("biz2").textContent = C.businessName;
  $("title").textContent = C.pageTitle;
  $("desc").textContent = C.description;
  $("cEmail").textContent = "✉ " + C.contactEmail;
  $("cPhone").textContent = "☎ " + C.contactPhone;

  var fields = ["amount", "email", "phone", "name", "rollNo", "branch", "section", "batch"];
  var amount = $("amount"), pay = $("pay");
  function fmt(v) { v = parseFloat(v); return isNaN(v) ? "0.00" : v.toFixed(2); }
  amount.addEventListener("input", function () { pay.textContent = "Pay ₹ " + fmt(amount.value); });

  function upiParams(d, tr) {
    return "pa=" + encodeURIComponent(C.upiId) +
      "&pn=" + encodeURIComponent(C.payeeName) +
      "&am=" + encodeURIComponent(fmt(d.amount)) +
      "&cu=INR" +
      "&tn=" + encodeURIComponent("TKRCET Fees " + d.rollNo) +
      "&tr=" + encodeURIComponent(tr);
  }

  $("f").addEventListener("submit", function (e) {
    e.preventDefault();
    var err = $("err"); err.textContent = "";
    var d = {};
    for (var i = 0; i < fields.length; i++) {
      d[fields[i]] = $(fields[i]).value.trim();
      if (!d[fields[i]]) { err.textContent = "Please fill all required fields."; $(fields[i]).focus(); return; }
    }
    if (!(parseFloat(d.amount) >= 1)) { err.textContent = "Enter a valid amount."; return; }
    if (!/^\S+@\S+\.\S+$/.test(d.email)) { err.textContent = "Enter a valid email."; return; }
    if (!/^[6-9]\d{9}$/.test(d.phone)) { err.textContent = "Enter a valid 10-digit phone number."; return; }
    if (/YOUR_UPI_ID/.test(C.upiId)) { err.textContent = "UPI ID not configured (edit config.js)."; return; }

    var tr = "TKR" + Date.now();
    d.tr = tr;
    localStorage.setItem("tkrcet_pending", JSON.stringify(d));

    var p = upiParams(d, tr);
    var isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    var isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    var box = $("apps");
    box.style.display = "block";

    if (isMobile) {
      var links = isIOS
        ? [["Google Pay", "gpay://upi/pay?" + p], ["PhonePe", "phonepe://pay?" + p], ["Paytm", "paytmmp://pay?" + p], ["BHIM/Other", "upi://pay?" + p]]
        : [["Choose UPI App", "intent://pay?" + p + "#Intent;scheme=upi;end"], ["Google Pay", "tez://upi/pay?" + p], ["PhonePe", "phonepe://pay?" + p], ["Paytm", "paytmmp://pay?" + p]];
      var html = "<b>Select a UPI app to pay ₹ " + fmt(d.amount) + "</b><br>";
      links.forEach(function (l) { html += '<a href="' + l[1] + '">' + l[0] + "</a>"; });
      html += '<br><br><a class="done" href="utr.html">I have paid → Enter UTR</a>';
      box.innerHTML = html;
      if (!isIOS) window.location.href = links[0][1]; // opens Android app chooser
    } else {
      box.innerHTML = "<b>Scan with any UPI app to pay ₹ " + fmt(d.amount) + "</b><div id='qr'></div>" +
        '<br><a class="done" href="utr.html">I have paid → Enter UTR</a>';
      var s = document.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js";
      s.onload = function () { new QRCode($("qr"), { text: "upi://pay?" + p, width: 180, height: 180 }); };
      document.head.appendChild(s);
    }
  });
})();
