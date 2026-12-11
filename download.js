// The download page: the right installer for this computer, its install steps first, and the prices (from features.js).
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const ua = navigator.userAgent, plat = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
  const mobile = /Android|iPhone|iPad|iPod/i.test(ua) || (/Mac/.test(plat) && navigator.maxTouchPoints > 1);
  const os = mobile ? null : /Win/i.test(plat + ua) ? 'win' : /Mac/i.test(plat + ua) ? 'mac' : /Linux|X11/i.test(plat + ua) && !/CrOS/.test(ua) ? 'linux' : null;
  const NAMES = { win: 'Windows', mac: 'Mac', linux: 'Linux' };
  const links = [...document.querySelectorAll('#others a')];
  if (os) {
    const first = links.find(a => a.dataset.os === os);
    $('main').href = first.href;
    $('mainLabel').textContent = 'Download for ' + NAMES[os];
    $('mainSub').textContent = (os === 'win' ? 'Installer for Windows 10 and 11. ' : os === 'mac' ? 'For Apple Silicon and Intel Macs. ' : 'For Ubuntu and Debian (other systems: AppImage below). ') + 'Free for 30 days with every feature.';
  } else if (mobile) {
    $('main').hidden = true; $('mainSub').hidden = true; $('mobile').hidden = false;
  }
  // this computer's steps first; the others behind "Steps for other computers"
  const box = $('otherStepsBox');
  for (const d of document.querySelectorAll('[data-steps]')) if (os && d.dataset.steps !== os) box.appendChild(d);
  if (!os) $('otherSteps').hidden = true;
  const v = document.body.dataset.version;
  if (v && !v.startsWith('__')) $('ver').textContent = 'Version ' + v + ' · ';
  const F = window.PGFeatures, P = F && F.PAYMENT;
  if (P) {
    $('prices').innerHTML = P.prices.map(([k, p]) => `<div><b>${p}</b><span>${k}</span></div>`).join('');
    $('how').innerHTML = `Pay by <b>bKash</b> to <b>${P.bkash}</b>, then send the transaction ID and your computer's code on <b>WhatsApp</b> to <b>${P.whatsapp}</b>. You get a token back, usually the same day.`;
    $('report').href = F.reportLink();
  }
})();
