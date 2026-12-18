# Browser boundary

GardenBrowserApp is the existing application, with its original Shell, router, query provider, PWA status and telemetry. Browser initialization is explicit. The legacy entry delegates to it. Do not mount this router inside a Start RouterProvider: that would create competing navigation ownership. Next integration must reuse route definitions under one router or isolate the legacy runtime as a separate document. Keep the public lab synthetic and never attach production data.

ShellBrowserEffects is loaded only after mount. Sync consent, OCR cleanup and document area/date snap effects are preserved. Other Shell imports still require an SSR audit. Orb image preparation failed before typecheck; CI now explicitly checks the original React application as well.
