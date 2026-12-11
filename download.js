// The download page: the right installer for this computer, with its install steps first.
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
    $('mainSub').textContent = os === 'win' ? 'For Windows 10 and 11.' : os === 'mac' ? 'For Apple Silicon and Intel Macs.' : 'For Ubuntu and Debian (other systems: AppImage below).';
  } else if (mobile) {
    $('main').hidden = true; $('mainSub').hidden = true; $('mobile').hidden = false;
  }
  // this computer's steps first; the others behind "Steps for other computers"
  const box = $('otherStepsBox');
  for (const d of document.querySelectorAll('[data-steps]')) if (os && d.dataset.steps !== os) box.appendChild(d);
  if (!os) $('otherSteps').hidden = true;
  const v = document.body.dataset.version;
  if (v && !v.startsWith('__')) $('ver').textContent = 'Version ' + v + ' · ';
  const F = window.PGFeatures;
  if (F) $('report').href = F.reportLink();
})();
