// Every page: apply the saved theme before the page is drawn, so it does not flash in the wrong colours.
try { const t = localStorage.getItem('ccp.theme'); if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; } catch (_) {}
