// iOS needs viewport-fit=cover (records 0152, 0262). Android ends the page
// above its bar, yet Firefox 150+ reports it as an inset (Mozilla 2057232,
// 2073972): drop cover and zero the insets index.css reads (record 0371).
if (/Android/i.test(navigator.userAgent)) {
  var m = document.querySelector('meta[name="viewport"]')
  if (m) m.setAttribute('content', m.getAttribute('content').replace(/,\s*viewport-fit=cover/, ''))
  var r = document.documentElement.style
  ;['top', 'right', 'bottom', 'left'].forEach(function (s) { r.setProperty('--safe-' + s, '0px') })
}
