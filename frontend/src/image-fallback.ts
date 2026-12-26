const placeholder =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">' +
      '<rect width="600" height="600" fill="#f3ebe4"/>' +
      '<text x="300" y="310" font-family="Arial,sans-serif" font-size="28" fill="#8a6f63" text-anchor="middle">Photo coming soon</text>' +
      '</svg>',
  )

document.addEventListener(
  'error',
  (event) => {
    const target = event.target
    if (target instanceof HTMLImageElement && !target.dataset.fallback) {
      target.dataset.fallback = '1'
      target.src = placeholder
    }
  },
  true,
)
