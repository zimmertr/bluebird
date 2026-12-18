// iOS needs viewport-fit=cover (records 0152, 0262). Android ends the page
// above its bar, yet Firefox 150+ reports it as an inset (Mozilla 2057232,
// 2073972): drop cover and zero the insets index.css reads (record 0371).
var m = document.querySelector('meta[name="viewport"]')
if (/Android/i.test(navigator.userAgent)) {
  if (m) m.setAttribute('content', m.getAttribute('content').replace(/,\s*viewport-fit=cover/, ''))
  var r = document.documentElement.style
  ;['top', 'right', 'bottom', 'left'].forEach(function (s) { r.setProperty('--safe-' + s, '0px') })
}
// iOS zooms into a field whose text is under 16px; a phone's are 14px.
// maximum-scale stops that and still lets a pinch zoom there (record 0461).
if (m && (/iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1))) {
  m.setAttribute('content', m.getAttribute('content') + ', maximum-scale=1')
}
