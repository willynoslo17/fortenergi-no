/* Nordic supplier bridge: CJ / Printify / Gelato / Printful catalogs load in parallel and are shown together as one
   storefront grid ("Alle produkter"). Each source is rendered as soon as it arrives; supplier data stays internal. */
(function () {
  "use strict";

  const ENDPOINTS = {
    cj: "/api/cj-products",
    printify: "/api/printify-products",
    gelato: "/api/gelato-products",
    printful: "/api/printful-products"
  };
  /** CJ search keywords → Printify/Gelato/Printful sector keys */
  const POD_QUERY_ALIAS = {
    "phone accessories": "electronics",
    "mobile accessories": "electronics",
    "computer accessories": "electronics",
    "smart home": "electronics",
    "wearable technology": "electronics",
    "wearables": "electronics",
    "educational toys": "toys",
    "montessori toys": "toys",
    "stem toys": "toys",
    "baby toys": "toys",
    "hair care": "beauty",
    "skincare": "beauty",
    "perfume": "beauty",
    "facial": "beauty",
    "cosmetic": "beauty"
  };
  function podQuery(q) {
    const key = String(q || "").toLowerCase();
    return POD_QUERY_ALIAS[key] || key;
  }
  const LOCAL_FILES = {
    cj: "catalog/selected-products.json",
    printify: "catalog/printify-selected.json",
    printifyFallback: "catalog/printify-products.json",
    gelato: "catalog/gelato-products.json",
    printful: "catalog/printful-products.json"
  };
  const ID_BASE = { cj: 10001, printify: 20001, gelato: 30001, printful: 40001 };
  /** Customer-facing text never includes a sourcing brand. */
  function stripSupplierWords(value) {
    return String(value || "").replace(/\b(cj(?:\s*dropshipping)?|printify|gelato|printful|dropi)\b/gi, " ").replace(/\s{2,}/g, " ").trim();
  }
  const LABELS = { cj: "CJ", printify: "Printify", gelato: "Gelato", printful: "Printful" };
  /** A slow supplier endpoint never blocks the grid: after this many ms its local fallback is used instead. */
  const SOURCE_TIMEOUT_MS = 8000;
  /** Gelato (live prices from the Gelato API) loads in the background and may take longer; it never delays readiness. */
  const BACKGROUND_TIMEOUT_MS = 30000;
  const BACKGROUND_SOURCES = ["gelato"];
  /* Owner decision 2026-10-17: only the store's real CJ products are shown; Printify/Gelato/Printful (POD merch) are off. */
  /* 2026-12-08: Willy approved publishing Fortenergi's 19 EU-printed Printify products with the store's own design, INCLUDING the mugs. Printify is on, but only for the ids in PRINTIFY_ALLOW. */
  const SOURCE_ORDER = ["cj", "printify"];
  /* Explicit allow-list (08.12): EU print location only (Germany / Czech Republic). Any other Printify item (e.g. unpriced rows) stays invisible. */
  const PRINTIFY_ALLOW = new Set(["pfy-suv-fortenergi-banderas-escandinavas-1016", "pfy-suv-fortenergi-banderas-escandinavas-145-s", "pfy-suv-fortenergi-banderas-escandinavas-145-m", "pfy-suv-fortenergi-banderas-escandinavas-145-l", "pfy-suv-fortenergi-banderas-escandinavas-145-xl", "pfy-suv-fortenergi-banderas-escandinavas-441", "pfy-suv-fortenergi-banderas-escandinavas-443", "pfy-suv-fortenergi-banderas-escandinavas-475", "pfy-suv-fortenergi-banderas-escandinavas-476", "pfy-suv-fortenergi-banderas-escandinavas-49-s", "pfy-suv-fortenergi-banderas-escandinavas-49-m", "pfy-suv-fortenergi-banderas-escandinavas-49-l", "pfy-suv-fortenergi-banderas-escandinavas-49-xl", "pfy-suv-fortenergi-banderas-escandinavas-731", "pfy-suv-fortenergi-banderas-escandinavas-77-s", "pfy-suv-fortenergi-banderas-escandinavas-77-m", "pfy-suv-fortenergi-banderas-escandinavas-77-l", "pfy-suv-fortenergi-banderas-escandinavas-77-xl", "pfy-suv-fortenergi-navidad-1016", "pfy-suv-fortenergi-navidad-145-s", "pfy-suv-fortenergi-navidad-145-m", "pfy-suv-fortenergi-navidad-145-l", "pfy-suv-fortenergi-navidad-145-xl", "pfy-suv-fortenergi-navidad-441", "pfy-suv-fortenergi-navidad-443", "pfy-suv-fortenergi-navidad-475", "pfy-suv-fortenergi-navidad-476", "pfy-suv-fortenergi-navidad-49-s", "pfy-suv-fortenergi-navidad-49-m", "pfy-suv-fortenergi-navidad-49-l", "pfy-suv-fortenergi-navidad-49-xl", "pfy-suv-fortenergi-navidad-731", "pfy-suv-fortenergi-navidad-77-s", "pfy-suv-fortenergi-navidad-77-m", "pfy-suv-fortenergi-navidad-77-l", "pfy-suv-fortenergi-navidad-77-xl", "pfy-suv-fortenergi-vicuna-reno-49-s", "pfy-suv-fortenergi-vicuna-reno-49-m", "pfy-suv-fortenergi-vicuna-reno-49-l", "pfy-suv-fortenergi-vicuna-reno-49-xl", "pfy-suv-fortenergi-alpaca-alce-1016", "pfy-suv-fortenergi-alpaca-alce-145-s", "pfy-suv-fortenergi-alpaca-alce-145-m", "pfy-suv-fortenergi-alpaca-alce-145-l", "pfy-suv-fortenergi-alpaca-alce-145-xl", "pfy-suv-fortenergi-alpaca-alce-441", "pfy-suv-fortenergi-alpaca-alce-443", "pfy-suv-fortenergi-alpaca-alce-475", "pfy-suv-fortenergi-alpaca-alce-476", "pfy-suv-fortenergi-alpaca-alce-49-s", "pfy-suv-fortenergi-alpaca-alce-49-m", "pfy-suv-fortenergi-alpaca-alce-49-l", "pfy-suv-fortenergi-alpaca-alce-49-xl", "pfy-suv-fortenergi-alpaca-alce-731", "pfy-suv-fortenergi-alpaca-alce-77-s", "pfy-suv-fortenergi-alpaca-alce-77-m", "pfy-suv-fortenergi-alpaca-alce-77-l", "pfy-suv-fortenergi-alpaca-alce-77-xl", "pfy-suv-fortenergi-troll-1016", "pfy-suv-fortenergi-troll-145-s", "pfy-suv-fortenergi-troll-145-m", "pfy-suv-fortenergi-troll-145-l", "pfy-suv-fortenergi-troll-145-xl", "pfy-suv-fortenergi-troll-441", "pfy-suv-fortenergi-troll-443", "pfy-suv-fortenergi-troll-475", "pfy-suv-fortenergi-troll-476", "pfy-suv-fortenergi-troll-49-s", "pfy-suv-fortenergi-troll-49-m", "pfy-suv-fortenergi-troll-49-l", "pfy-suv-fortenergi-troll-49-xl", "pfy-suv-fortenergi-troll-731", "pfy-suv-fortenergi-troll-77-s", "pfy-suv-fortenergi-troll-77-m", "pfy-suv-fortenergi-troll-77-l", "pfy-suv-fortenergi-troll-77-xl", "pfy-suv-fortenergi-vicuna-reno-1016", "pfy-suv-fortenergi-vicuna-reno-145-s", "pfy-suv-fortenergi-vicuna-reno-145-m", "pfy-suv-fortenergi-vicuna-reno-145-l", "pfy-suv-fortenergi-vicuna-reno-145-xl", "pfy-suv-fortenergi-vicuna-reno-441", "pfy-suv-fortenergi-vicuna-reno-443", "pfy-suv-fortenergi-vicuna-reno-475", "pfy-suv-fortenergi-vicuna-reno-476", "pfy-suv-fortenergi-vicuna-reno-731", "pfy-suv-fortenergi-vicuna-reno-77-s", "pfy-suv-fortenergi-vicuna-reno-77-m", "pfy-suv-fortenergi-vicuna-reno-77-l", "pfy-suv-fortenergi-vicuna-reno-77-xl", "pfy-fitness-mug-std", "pfy-fitness-mug-eu", "pfy-fitness-tote", "pfy-fitness-poster-art", "pfy-fitness-poster-type", "pfy-fitness-journal", "pfy-fitness-sticker", "pfy-fitness-tee-black-s", "pfy-fitness-tee-black-m", "pfy-fitness-tee-black-l", "pfy-fitness-tee-black-xl", "pfy-fitness-hoodie-black-s", "pfy-fitness-hoodie-black-m", "pfy-fitness-hoodie-black-l", "pfy-fitness-hoodie-black-xl", "pfy-fitness-crew-grey-s", "pfy-fitness-crew-grey-m", "pfy-fitness-crew-grey-l", "pfy-fitness-crew-grey-xl", "pfy-sg-fortenergi-nt00-145-s", "pfy-sg-fortenergi-nt00-145-m", "pfy-sg-fortenergi-nt00-145-l", "pfy-sg-fortenergi-nt00-145-xl", "pfy-sg-fortenergi-nt01-145-s", "pfy-sg-fortenergi-nt01-145-m", "pfy-sg-fortenergi-nt01-145-l", "pfy-sg-fortenergi-nt01-145-xl", "pfy-sg-fortenergi-nt02-145-s", "pfy-sg-fortenergi-nt02-145-m", "pfy-sg-fortenergi-nt02-145-l", "pfy-sg-fortenergi-nt02-145-xl", "pfy-sg-fortenergi-nt03-145-s", "pfy-sg-fortenergi-nt03-145-m", "pfy-sg-fortenergi-nt03-145-l", "pfy-sg-fortenergi-nt03-145-xl", "pfy-sg-fortenergi-nt04-145-s", "pfy-sg-fortenergi-nt04-145-m", "pfy-sg-fortenergi-nt04-145-l", "pfy-sg-fortenergi-nt04-145-xl", "pfy-sg-fortenergi-nt05-145-s", "pfy-sg-fortenergi-nt05-145-m", "pfy-sg-fortenergi-nt05-145-l", "pfy-sg-fortenergi-nt05-145-xl", "pfy-sg-fortenergi-nt06-145-s", "pfy-sg-fortenergi-nt06-145-m", "pfy-sg-fortenergi-nt06-145-l", "pfy-sg-fortenergi-nt06-145-xl", "pfy-sg-fortenergi-nt07-145-s", "pfy-sg-fortenergi-nt07-145-m", "pfy-sg-fortenergi-nt07-145-l", "pfy-sg-fortenergi-nt07-145-xl", "pfy-sg-fortenergi-nt08-145-s", "pfy-sg-fortenergi-nt08-145-m", "pfy-sg-fortenergi-nt08-145-l", "pfy-sg-fortenergi-nt08-145-xl", "pfy-sg-fortenergi-nt09-145-s", "pfy-sg-fortenergi-nt09-145-m", "pfy-sg-fortenergi-nt09-145-l", "pfy-sg-fortenergi-nt09-145-xl", "pfy-sg-fortenergi-nt10-145-s", "pfy-sg-fortenergi-nt10-145-m", "pfy-sg-fortenergi-nt10-145-l", "pfy-sg-fortenergi-nt10-145-xl", "pfy-sg-fortenergi-nt11-145-s", "pfy-sg-fortenergi-nt11-145-m", "pfy-sg-fortenergi-nt11-145-l", "pfy-sg-fortenergi-nt11-145-xl", "pfy-sg-fortenergi-nt12-145-s", "pfy-sg-fortenergi-nt12-145-m", "pfy-sg-fortenergi-nt12-145-l", "pfy-sg-fortenergi-nt12-145-xl", "pfy-sg-fortenergi-nt13-145-s", "pfy-sg-fortenergi-nt13-145-m", "pfy-sg-fortenergi-nt13-145-l", "pfy-sg-fortenergi-nt13-145-xl", "pfy-sg-fortenergi-nt14-145-s", "pfy-sg-fortenergi-nt14-145-m", "pfy-sg-fortenergi-nt14-145-l", "pfy-sg-fortenergi-nt14-145-xl", "pfy-sg-fortenergi-nt15-145-s", "pfy-sg-fortenergi-nt15-145-m", "pfy-sg-fortenergi-nt15-145-l", "pfy-sg-fortenergi-nt15-145-xl", "pfy-sg-fortenergi-nt16-145-s", "pfy-sg-fortenergi-nt16-145-m", "pfy-sg-fortenergi-nt16-145-l", "pfy-sg-fortenergi-nt16-145-xl", "pfy-sg-fortenergi-nt17-145-s", "pfy-sg-fortenergi-nt17-145-m", "pfy-sg-fortenergi-nt17-145-l", "pfy-sg-fortenergi-nt17-145-xl", "pfy-sg-fortenergi-nt18-145-s", "pfy-sg-fortenergi-nt18-145-m", "pfy-sg-fortenergi-nt18-145-l", "pfy-sg-fortenergi-nt18-145-xl", "pfy-sg-fortenergi-nt19-145-s", "pfy-sg-fortenergi-nt19-145-m", "pfy-sg-fortenergi-nt19-145-l", "pfy-sg-fortenergi-nt19-145-xl", "pfy-sg-fortenergi-nt20-145-s", "pfy-sg-fortenergi-nt20-145-m", "pfy-sg-fortenergi-nt20-145-l", "pfy-sg-fortenergi-nt20-145-xl", "pfy-sg-fortenergi-nt21-145-s", "pfy-sg-fortenergi-nt21-145-m", "pfy-sg-fortenergi-nt21-145-l", "pfy-sg-fortenergi-nt21-145-xl", "pfy-sg-fortenergi-nt22-145-s", "pfy-sg-fortenergi-nt22-145-m", "pfy-sg-fortenergi-nt22-145-l", "pfy-sg-fortenergi-nt22-145-xl", "pfy-sg-fortenergi-nt23-145-s", "pfy-sg-fortenergi-nt23-145-m", "pfy-sg-fortenergi-nt23-145-l", "pfy-sg-fortenergi-nt23-145-xl", "pfy-sg-fortenergi-nt24-145-s", "pfy-sg-fortenergi-nt24-145-m", "pfy-sg-fortenergi-nt24-145-l", "pfy-sg-fortenergi-nt24-145-xl", "pfy-sg-fortenergi-nt25-145-s", "pfy-sg-fortenergi-nt25-145-m", "pfy-sg-fortenergi-nt25-145-l", "pfy-sg-fortenergi-nt25-145-xl", "pfy-sg-fortenergi-nt26-145-s", "pfy-sg-fortenergi-nt26-145-m", "pfy-sg-fortenergi-nt26-145-l", "pfy-sg-fortenergi-nt26-145-xl", "pfy-sg-fortenergi-nt27-145-s", "pfy-sg-fortenergi-nt27-145-m", "pfy-sg-fortenergi-nt27-145-l", "pfy-sg-fortenergi-nt27-145-xl", "pfy-sg-fortenergi-nt28-145-s", "pfy-sg-fortenergi-nt28-145-m", "pfy-sg-fortenergi-nt28-145-l", "pfy-sg-fortenergi-nt28-145-xl", "pfy-sg-fortenergi-nt29-145-s", "pfy-sg-fortenergi-nt29-145-m", "pfy-sg-fortenergi-nt29-145-l", "pfy-sg-fortenergi-nt29-145-xl", "pfy-sg-fortenergi-nt30-145-s", "pfy-sg-fortenergi-nt30-145-m", "pfy-sg-fortenergi-nt30-145-l", "pfy-sg-fortenergi-nt30-145-xl", "pfy-sg-fortenergi-nt31-145-s", "pfy-sg-fortenergi-nt31-145-m", "pfy-sg-fortenergi-nt31-145-l", "pfy-sg-fortenergi-nt31-145-xl", "pfy-sg-fortenergi-nt32-145-s", "pfy-sg-fortenergi-nt32-145-m", "pfy-sg-fortenergi-nt32-145-l", "pfy-sg-fortenergi-nt32-145-xl", "pfy-sg-fortenergi-nt33-145-s", "pfy-sg-fortenergi-nt33-145-m", "pfy-sg-fortenergi-nt33-145-l", "pfy-sg-fortenergi-nt33-145-xl", "pfy-sg-fortenergi-nt34-145-s", "pfy-sg-fortenergi-nt34-145-m", "pfy-sg-fortenergi-nt34-145-l", "pfy-sg-fortenergi-nt34-145-xl", "pfy-sg-fortenergi-nt35-145-s", "pfy-sg-fortenergi-nt35-145-m", "pfy-sg-fortenergi-nt35-145-l", "pfy-sg-fortenergi-nt35-145-xl", "pfy-sg-fortenergi-nt36-145-s", "pfy-sg-fortenergi-nt36-145-m", "pfy-sg-fortenergi-nt36-145-l", "pfy-sg-fortenergi-nt36-145-xl", "pfy-sg-fortenergi-nt37-145-s", "pfy-sg-fortenergi-nt37-145-m", "pfy-sg-fortenergi-nt37-145-l", "pfy-sg-fortenergi-nt37-145-xl", "pfy-sg-fortenergi-nt38-145-s", "pfy-sg-fortenergi-nt38-145-m", "pfy-sg-fortenergi-nt38-145-l", "pfy-sg-fortenergi-nt38-145-xl", "pfy-sg-fortenergi-nt39-145-s", "pfy-sg-fortenergi-nt39-145-m", "pfy-sg-fortenergi-nt39-145-l", "pfy-sg-fortenergi-nt39-145-xl", "pfy-sg-fortenergi-nt40-145-s", "pfy-sg-fortenergi-nt40-145-m", "pfy-sg-fortenergi-nt40-145-l", "pfy-sg-fortenergi-nt40-145-xl", "pfy-sg-fortenergi-nt41-145-s", "pfy-sg-fortenergi-nt41-145-m", "pfy-sg-fortenergi-nt41-145-l", "pfy-sg-fortenergi-nt41-145-xl", "pfy-sg-fortenergi-nt42-145-s", "pfy-sg-fortenergi-nt42-145-m", "pfy-sg-fortenergi-nt42-145-l", "pfy-sg-fortenergi-nt42-145-xl", "pfy-sg-fortenergi-nt43-145-s", "pfy-sg-fortenergi-nt43-145-m", "pfy-sg-fortenergi-nt43-145-l", "pfy-sg-fortenergi-nt43-145-xl", "pfy-sg-fortenergi-nt44-145-s", "pfy-sg-fortenergi-nt44-145-m", "pfy-sg-fortenergi-nt44-145-l", "pfy-sg-fortenergi-nt44-145-xl", "pfy-sg-fortenergi-nt45-145-s", "pfy-sg-fortenergi-nt45-145-m", "pfy-sg-fortenergi-nt45-145-l", "pfy-sg-fortenergi-nt45-145-xl", "pfy-sg-fortenergi-nt46-145-s", "pfy-sg-fortenergi-nt46-145-m", "pfy-sg-fortenergi-nt46-145-l", "pfy-sg-fortenergi-nt46-145-xl", "pfy-sg-fortenergi-nt47-145-s", "pfy-sg-fortenergi-nt47-145-m", "pfy-sg-fortenergi-nt47-145-l", "pfy-sg-fortenergi-nt47-145-xl", "pfy-sg-fortenergi-nt48-145-s", "pfy-sg-fortenergi-nt48-145-m", "pfy-sg-fortenergi-nt48-145-l", "pfy-sg-fortenergi-nt48-145-xl", "pfy-sg-fortenergi-nt49-145-s", "pfy-sg-fortenergi-nt49-145-m", "pfy-sg-fortenergi-nt49-145-l", "pfy-sg-fortenergi-nt49-145-xl", "pfy-sg-fortenergi-nt50-145-s", "pfy-sg-fortenergi-nt50-145-m", "pfy-sg-fortenergi-nt50-145-l", "pfy-sg-fortenergi-nt50-145-xl", "pfy-sg-fortenergi-nt51-145-s", "pfy-sg-fortenergi-nt51-145-m", "pfy-sg-fortenergi-nt51-145-l", "pfy-sg-fortenergi-nt51-145-xl", "pfy-sg-fortenergi-nt52-145-s", "pfy-sg-fortenergi-nt52-145-m", "pfy-sg-fortenergi-nt52-145-l", "pfy-sg-fortenergi-nt52-145-xl", "pfy-sg-fortenergi-nt53-145-s", "pfy-sg-fortenergi-nt53-145-m", "pfy-sg-fortenergi-nt53-145-l", "pfy-sg-fortenergi-nt53-145-xl", "pfy-sg-fortenergi-nt54-145-s", "pfy-sg-fortenergi-nt54-145-m", "pfy-sg-fortenergi-nt54-145-l", "pfy-sg-fortenergi-nt54-145-xl", "pfy-sg-fortenergi-nt55-145-s", "pfy-sg-fortenergi-nt55-145-m", "pfy-sg-fortenergi-nt55-145-l", "pfy-sg-fortenergi-nt55-145-xl", "pfy-sg-fortenergi-nt56-145-s", "pfy-sg-fortenergi-nt56-145-m", "pfy-sg-fortenergi-nt56-145-l", "pfy-sg-fortenergi-nt56-145-xl", "pfy-sg-fortenergi-nt57-145-s", "pfy-sg-fortenergi-nt57-145-m", "pfy-sg-fortenergi-nt57-145-l", "pfy-sg-fortenergi-nt57-145-xl", "pfy-sg-fortenergi-nt58-145-s", "pfy-sg-fortenergi-nt58-145-m", "pfy-sg-fortenergi-nt58-145-l", "pfy-sg-fortenergi-nt58-145-xl", "pfy-sg-fortenergi-nt59-145-s", "pfy-sg-fortenergi-nt59-145-m", "pfy-sg-fortenergi-nt59-145-l", "pfy-sg-fortenergi-nt59-145-xl", "pfy-sg-fortenergi-nt60-145-s", "pfy-sg-fortenergi-nt60-145-m", "pfy-sg-fortenergi-nt60-145-l", "pfy-sg-fortenergi-nt60-145-xl", "pfy-sg-fortenergi-nt61-145-s", "pfy-sg-fortenergi-nt61-145-m", "pfy-sg-fortenergi-nt61-145-l", "pfy-sg-fortenergi-nt61-145-xl", "pfy-sg-fortenergi-nt62-145-s", "pfy-sg-fortenergi-nt62-145-m", "pfy-sg-fortenergi-nt62-145-l", "pfy-sg-fortenergi-nt62-145-xl", "pfy-sg-fortenergi-nt63-145-s", "pfy-sg-fortenergi-nt63-145-m", "pfy-sg-fortenergi-nt63-145-l", "pfy-sg-fortenergi-nt63-145-xl", "pfy-sg-fortenergi-nt64-145-s", "pfy-sg-fortenergi-nt64-145-m", "pfy-sg-fortenergi-nt64-145-l", "pfy-sg-fortenergi-nt64-145-xl", "pfy-sg-fortenergi-nt65-145-s", "pfy-sg-fortenergi-nt65-145-m", "pfy-sg-fortenergi-nt65-145-l", "pfy-sg-fortenergi-nt65-145-xl", "pfy-sg-fortenergi-nt66-145-s", "pfy-sg-fortenergi-nt66-145-m", "pfy-sg-fortenergi-nt66-145-l", "pfy-sg-fortenergi-nt66-145-xl", "pfy-sg-fortenergi-nt67-145-s", "pfy-sg-fortenergi-nt67-145-m", "pfy-sg-fortenergi-nt67-145-l", "pfy-sg-fortenergi-nt67-145-xl", "pfy-sg-fortenergi-nt68-145-s", "pfy-sg-fortenergi-nt68-145-m", "pfy-sg-fortenergi-nt68-145-l", "pfy-sg-fortenergi-nt68-145-xl", "pfy-sg-fortenergi-nt69-145-s", "pfy-sg-fortenergi-nt69-145-m", "pfy-sg-fortenergi-nt69-145-l", "pfy-sg-fortenergi-nt69-145-xl", "pfy-sg-fortenergi-nt70-145-s", "pfy-sg-fortenergi-nt70-145-m", "pfy-sg-fortenergi-nt70-145-l", "pfy-sg-fortenergi-nt70-145-xl", "pfy-sg-fortenergi-nt71-145-s", "pfy-sg-fortenergi-nt71-145-m", "pfy-sg-fortenergi-nt71-145-l", "pfy-sg-fortenergi-nt71-145-xl", "pfy-sg-fortenergi-nt72-145-s", "pfy-sg-fortenergi-nt72-145-m", "pfy-sg-fortenergi-nt72-145-l", "pfy-sg-fortenergi-nt72-145-xl", "pfy-sg-fortenergi-nt73-145-s", "pfy-sg-fortenergi-nt73-145-m", "pfy-sg-fortenergi-nt73-145-l", "pfy-sg-fortenergi-nt73-145-xl", "pfy-sg-fortenergi-nt74-145-s", "pfy-sg-fortenergi-nt74-145-m", "pfy-sg-fortenergi-nt74-145-l", "pfy-sg-fortenergi-nt74-145-xl", "pfy-sg-fortenergi-nt75-145-s", "pfy-sg-fortenergi-nt75-145-m", "pfy-sg-fortenergi-nt75-145-l", "pfy-sg-fortenergi-nt75-145-xl"]);
  const PRINTIFY_EU_ORIGINS = new Set(["Germany", "Czech Republic"]);
  function printifyAllowed(item) { return Boolean(item) && PRINTIFY_ALLOW.has(String(item.id)) && PRINTIFY_EU_ORIGINS.has(String(item.origin || "")); }
  /** Customer-facing (Norwegian) names for supplier category values. Per-store overrides: config.catMap. */
  const CAT_NB = {
    "apparel": "Klær",
    "kids apparel": "Barneklær",
    "baby apparel": "Babyklær",
    "mugs": "Krus",
    "posters": "Plakater",
    "canvas": "Lerretsbilder",
    "bags": "Vesker",
    "tote-bags": "Handlenett",
    "stationery": "Papirvarer",
    "accessories": "Tilbehør",
    "home": "Hjem",
    "phone-cases": "Mobildeksler"
  };
  const BRAND_COLORS = {
    cj: "#0f766e",
    printify: "#7c3aed",
    gelato: "#ea580c",
    printful: "#2563eb"
  };

  window.nordicCatalogs = { cj: [], printify: [], gelato: [], printful: [] };
  window.nordicActiveSupplier = "cj";

  /* Prices come only from the server: catalog APIs and the public /catalog fallback JSON carry the final NOK price
     (`priceNok`, rule in functions/_shared/pricing.ts) and never the supplier cost. Items without a price are hidden. */
  /** `base` stays EUR-denominated (pages show base x market rate); NOK 11.7 per EUR, same as markets.NO.rate. */
  const NOK_PER_EUR = 11.7;

  function priceNok(item) {
    const nok = Number(item && item.priceNok);
    return Number.isFinite(nok) && nok > 0 ? nok : 0;
  }

  /* Supplier/catalog status is internal: kept on <html data-catalog-status> for debugging, never shown to customers. */
  function setStatus(text, online) {
    document.documentElement.setAttribute("data-catalog-status", (online ? "online: " : "offline: ") + text);
  }

  function curated(item, index, category, provider) {
    const nok = priceNok(item);
    const baseId = ID_BASE[provider] || 90001;
    const rawId = item.id != null ? String(item.id) : "";
    /* UI ids must be exact numbers. Long supplier ids (19-digit CJ pids) are never rounded:
       the UI uses their last 15 digits and the full id stays a string in externalId / cjPid. */
    const tail = /^\d+$/.test(rawId) ? (Number.isSafeInteger(Number(rawId)) ? Number(rawId) : Number(rawId.slice(-15))) : 0;
    const numericId = tail > 0 ? tail : null;
    const out = {
      id: numericId != null ? numericId : baseId + index,
      externalId: String(item.id || item.gelatoProductUid || item.printfulProductId || item.printifyProductId || ""),
      name: stripSupplierWords(item.name) || "Produkt",
      cat: item.category || item.cat || category,
      base: nok > 0 ? nok / NOK_PER_EUR : 0,
      priceNok: nok,
      v: "v" + ((index % 4) + 1),
      tag: stripSupplierWords(item.category || item.cat || category) || category,
      brand: item.brand || LABELS[provider] || provider,
      image: item.image || "",
      sku: item.sku || "",
      supplier: item.supplier || LABELS[provider] || provider,
      provider: provider,
      badgeColor: BRAND_COLORS[provider] || "#334155"
    };
    if (item.printifyProductId) out.printifyProductId = item.printifyProductId;
    if (item.printifyVariantId) out.printifyVariantId = item.printifyVariantId;
    if (item.printifyProductId && item.size) out.size = String(item.size); /* one card per garment: size is a choice */
    if (item.printfulProductId) out.printfulProductId = item.printfulProductId;
    if (item.gelatoProductUid) out.gelatoProductUid = item.gelatoProductUid;
    if (item.printfulSyncVariantId) out.printfulSyncVariantId = String(item.printfulSyncVariantId);
    if (item.printfulVariantId) out.printfulVariantId = String(item.printfulVariantId);
    if (item.printfulSource) out.printfulSource = String(item.printfulSource);
    if (provider === "cj" && rawId) out.cjPid = rawId;
    if (item.quote) out.quote = String(item.quote);
    return out;
  }

  async function loadJson(url) {
    try {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) return [];
      const data = await response.json();
      if (Array.isArray(data)) return data;
      if (Array.isArray(data.products)) return data.products;
      return [];
    } catch (_) {
      return [];
    }
  }

  async function loadApiProducts(endpoint, ms) {
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), ms || SOURCE_TIMEOUT_MS);
    try {
      const response = await fetch(endpoint, { signal: timeout.signal, cache: "no-store" });
      if (!response.ok) return [];
      const payload = await response.json();
      if (Array.isArray(payload.products)) return payload.products;
      if (Array.isArray(payload)) return payload;
      return [];
    } catch (_) {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }

  /* Items whose name matches config.cjExclude are hidden unless CJ reports a CE certification (store setting). */
  function cjAllowed(config) {
    if (!config || !config.cjExclude) return () => true;
    const rx = new RegExp(config.cjExclude, "i");
    return item => !rx.test(String(item.name || item.nameEn || "")) || item.hasCECertification === true || item.hasCECertification === "true";
  }

  async function loadCjSelected(config) {
    const allowed = cjAllowed(config);
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), SOURCE_TIMEOUT_MS);
    try {
      const url = ENDPOINTS.cj + "?q=" + encodeURIComponent(config.query || "");
      const response = await fetch(url, { signal: timeout.signal, cache: "no-store" });
      if (response.ok) {
        const payload = await response.json();
        if (Array.isArray(payload.products) && payload.products.length) {
          return payload.products
            .filter(allowed)
            .map((item, index) => curated({ ...item, brand: item.brand || "CJ Dropshipping", supplier: item.supplier || "CJ Dropshipping" }, index, config.category, "cj"))
            .filter(item => item.base > 0)
            .slice(0, 1500); // curated set (150) + trend winners
        }
      }
    } catch (_) {
      /* fall through to local */
    } finally {
      clearTimeout(timer);
    }
    if (config.cjLocalFallback === false) return []; // store sells CJ winners only (no generic local fallback)
    const localItems = await loadJson(LOCAL_FILES.cj);
    return localItems.filter(allowed).map((item, index) => curated(item, index, config.category, "cj")).filter(item => item.base > 0).slice(0, 150);
  }

  async function loadPodCatalog(provider, category, query) {
    if (!SOURCE_ORDER.includes(provider)) return []; // POD sources disabled: no request, nothing rendered
    const q = encodeURIComponent(podQuery(query || ""));
    let apiItems = await loadApiProducts(ENDPOINTS[provider] + "?q=" + q, BACKGROUND_SOURCES.includes(provider) ? BACKGROUND_TIMEOUT_MS : SOURCE_TIMEOUT_MS);
    if (provider === "printify") apiItems = apiItems.filter(printifyAllowed); // only the approved EU-printed products
    if (apiItems.length) {
      return apiItems.map((item, index) => curated({ ...item, provider }, index, category, provider)).filter(item => item.base > 0).slice(0, 1200);
    }
    // Printify may still use curated selected JSON. Gelato/Printful NEVER use *-selected clones.
    if (provider === "printify") {
      const selected = (await loadJson(LOCAL_FILES.printify)).filter(printifyAllowed);
      if (selected.length) {
        return selected.map((item, index) => curated(item, index, category, provider)).filter(item => item.base > 0).slice(0, 1200);
      }
      const fallback = (await loadJson(LOCAL_FILES.printifyFallback)).filter(printifyAllowed);
      return fallback.map((item, index) => curated(item, index, category, provider)).filter(item => item.base > 0).slice(0, 1200);
    }
    // Empty local fallback only (never gelato-selected / printful-selected)
    const localItems = await loadJson(LOCAL_FILES[provider]);
    return localItems.map((item, index) => curated(item, index, category, provider)).filter(item => item.base > 0).slice(0, 1200);
  }

  /* Cart rendering looks items up with list.find(), so find() on the storefront list also searches every
     supplier catalog (e.g. items restored from a saved cart that are de-duplicated out of the grid). */
  /* Size/colour lines chosen in variant-picker.js: never in the grid, but found by the cart. */
  function variantPool(mapper) {
    const extra = typeof window.nordicVariantItems === "function" ? window.nordicVariantItems() : [];
    return mapper ? extra.map(mapper) : extra;
  }

  function withCrossCatalogFind(list, mapper) {
    const all = Object.keys(window.nordicCatalogs || {}).flatMap(k => Array.isArray(window.nordicCatalogs[k]) ? window.nordicCatalogs[k] : []);
    const pool = mapper ? all.map(mapper) : all;
    Object.defineProperty(list, "find", {
      value: function (predicate, thisArg) { return Array.prototype.find.call(this, predicate, thisArg) || pool.find(predicate, thisArg) || variantPool(mapper).find(predicate, thisArg); },
      configurable: true, writable: true, enumerable: false
    });
    return list;
  }

  /* Printful/Gelato categories are product-type names ("All-Over Print Tote Bag"): group them by keyword. */
  const POD_CAT_RULES = [
    [/\b(mugs?|cups?|tumblers?|bottles?)\b/i, "Krus"],
    [/\b(posters?|prints?|canvas|framed|wall art)\b/i, "Plakater"],
    [/\b(totes?|bags?|backpacks?|fanny|pouch)\b/i, "Vesker"],
    [/\b(t-?shirts?|tees?|hoodies?|sweatshirts?|crewnecks?|shirts?|tank|leggings|joggers|shorts|dress|onesie|bodysuit|apparel|socks)\b/i, "Klær"],
    [/\b(phone|iphone|samsung|case)\b/i, "Mobildeksler"],
    [/\b(notebooks?|journals?|stickers?|cards?|stationery)\b/i, "Papirvarer"],
    [/\b(hats?|caps?|beanies?|bucket)\b/i, "Tilbehør"],
    [/\b(pillows?|blankets?|towels?|mats?|aprons?|candles?|ornaments?)\b/i, "Hjem"]
  ];
  function podCategory(item) {
    const text = String(item.cat || "") + " " + String(item.name || "");
    const hit = POD_CAT_RULES.find(rule => rule[0].test(text));
    return hit ? hit[1] : "Tilbehør";
  }

  function catLabel(item, provider, cfg) {
    const raw = String(item.cat || "").trim();
    const key = raw.toLowerCase();
    if (cfg.catMap && cfg.catMap[key]) return cfg.catMap[key];
    /* CJ "category" is only the store sector / search word (e.g. "beauty"): use the store's own category name. */
    if (provider === "cj" || !key || key === String(cfg.query || "").toLowerCase() || key === podQuery(cfg.query)) return cfg.category || raw;
    if (CAT_NB[key]) return CAT_NB[key];
    if (provider === "printful" || provider === "gelato") return podCategory(item);
    return raw;
  }

  /* Storefront rule (owner, 2026-10-02): every product that has an image is shown. */
  /* 2026-10-31 (sincert): only products with a confirmed certificate are shown. Restore with restaurar_por_sku.py. */
  const NORDIC_CERT_ONLY = true;
  const NORDIC_CERTIFIED = new Set(["pfy-suv-fortenergi-banderas-escandinavas-1016", "pfy-suv-fortenergi-banderas-escandinavas-145-s", "pfy-suv-fortenergi-banderas-escandinavas-145-m", "pfy-suv-fortenergi-banderas-escandinavas-145-l", "pfy-suv-fortenergi-banderas-escandinavas-145-xl", "pfy-suv-fortenergi-banderas-escandinavas-441", "pfy-suv-fortenergi-banderas-escandinavas-443", "pfy-suv-fortenergi-banderas-escandinavas-475", "pfy-suv-fortenergi-banderas-escandinavas-476", "pfy-suv-fortenergi-banderas-escandinavas-49-s", "pfy-suv-fortenergi-banderas-escandinavas-49-m", "pfy-suv-fortenergi-banderas-escandinavas-49-l", "pfy-suv-fortenergi-banderas-escandinavas-49-xl", "pfy-suv-fortenergi-banderas-escandinavas-731", "pfy-suv-fortenergi-banderas-escandinavas-77-s", "pfy-suv-fortenergi-banderas-escandinavas-77-m", "pfy-suv-fortenergi-banderas-escandinavas-77-l", "pfy-suv-fortenergi-banderas-escandinavas-77-xl", "pfy-suv-fortenergi-navidad-1016", "pfy-suv-fortenergi-navidad-145-s", "pfy-suv-fortenergi-navidad-145-m", "pfy-suv-fortenergi-navidad-145-l", "pfy-suv-fortenergi-navidad-145-xl", "pfy-suv-fortenergi-navidad-441", "pfy-suv-fortenergi-navidad-443", "pfy-suv-fortenergi-navidad-475", "pfy-suv-fortenergi-navidad-476", "pfy-suv-fortenergi-navidad-49-s", "pfy-suv-fortenergi-navidad-49-m", "pfy-suv-fortenergi-navidad-49-l", "pfy-suv-fortenergi-navidad-49-xl", "pfy-suv-fortenergi-navidad-731", "pfy-suv-fortenergi-navidad-77-s", "pfy-suv-fortenergi-navidad-77-m", "pfy-suv-fortenergi-navidad-77-l", "pfy-suv-fortenergi-navidad-77-xl", "pfy-suv-fortenergi-vicuna-reno-49-s", "pfy-suv-fortenergi-vicuna-reno-49-m", "pfy-suv-fortenergi-vicuna-reno-49-l", "pfy-suv-fortenergi-vicuna-reno-49-xl", "pfy-suv-fortenergi-alpaca-alce-1016", "pfy-suv-fortenergi-alpaca-alce-145-s", "pfy-suv-fortenergi-alpaca-alce-145-m", "pfy-suv-fortenergi-alpaca-alce-145-l", "pfy-suv-fortenergi-alpaca-alce-145-xl", "pfy-suv-fortenergi-alpaca-alce-441", "pfy-suv-fortenergi-alpaca-alce-443", "pfy-suv-fortenergi-alpaca-alce-475", "pfy-suv-fortenergi-alpaca-alce-476", "pfy-suv-fortenergi-alpaca-alce-49-s", "pfy-suv-fortenergi-alpaca-alce-49-m", "pfy-suv-fortenergi-alpaca-alce-49-l", "pfy-suv-fortenergi-alpaca-alce-49-xl", "pfy-suv-fortenergi-alpaca-alce-731", "pfy-suv-fortenergi-alpaca-alce-77-s", "pfy-suv-fortenergi-alpaca-alce-77-m", "pfy-suv-fortenergi-alpaca-alce-77-l", "pfy-suv-fortenergi-alpaca-alce-77-xl", "pfy-suv-fortenergi-troll-1016", "pfy-suv-fortenergi-troll-145-s", "pfy-suv-fortenergi-troll-145-m", "pfy-suv-fortenergi-troll-145-l", "pfy-suv-fortenergi-troll-145-xl", "pfy-suv-fortenergi-troll-441", "pfy-suv-fortenergi-troll-443", "pfy-suv-fortenergi-troll-475", "pfy-suv-fortenergi-troll-476", "pfy-suv-fortenergi-troll-49-s", "pfy-suv-fortenergi-troll-49-m", "pfy-suv-fortenergi-troll-49-l", "pfy-suv-fortenergi-troll-49-xl", "pfy-suv-fortenergi-troll-731", "pfy-suv-fortenergi-troll-77-s", "pfy-suv-fortenergi-troll-77-m", "pfy-suv-fortenergi-troll-77-l", "pfy-suv-fortenergi-troll-77-xl", "pfy-suv-fortenergi-vicuna-reno-1016", "pfy-suv-fortenergi-vicuna-reno-145-s", "pfy-suv-fortenergi-vicuna-reno-145-m", "pfy-suv-fortenergi-vicuna-reno-145-l", "pfy-suv-fortenergi-vicuna-reno-145-xl", "pfy-suv-fortenergi-vicuna-reno-441", "pfy-suv-fortenergi-vicuna-reno-443", "pfy-suv-fortenergi-vicuna-reno-475", "pfy-suv-fortenergi-vicuna-reno-476", "pfy-suv-fortenergi-vicuna-reno-731", "pfy-suv-fortenergi-vicuna-reno-77-s", "pfy-suv-fortenergi-vicuna-reno-77-m", "pfy-suv-fortenergi-vicuna-reno-77-l", "pfy-suv-fortenergi-vicuna-reno-77-xl", "14125713896160344191", "14217848309864115509", "15353098880831358998", "15553492924391119790", "16347759645271720036", "16577629267177793710", "22235568980005109206", "23800492053732147013", "23996979998415068079", "28303434577016469179", "28708189017336284488", "30025690550164384934", "30156450233022293956", "30548429505119010505", "59295934360421141992", "62585772243195564409", "85526642805196345821", "pfy-fitness-crew-grey-l", "pfy-fitness-crew-grey-m", "pfy-fitness-crew-grey-s", "pfy-fitness-crew-grey-xl", "pfy-fitness-hoodie-black-l", "pfy-fitness-hoodie-black-m", "pfy-fitness-hoodie-black-s", "pfy-fitness-hoodie-black-xl", "pfy-fitness-journal", "pfy-fitness-poster-art", "pfy-fitness-poster-type", "pfy-fitness-sticker", "pfy-fitness-tee-black-l", "pfy-fitness-tee-black-m", "pfy-fitness-tee-black-s", "pfy-fitness-tee-black-xl", "pfy-fitness-tote", "pfy-fitness-mug-std", "pfy-fitness-mug-eu", "pfy-sg-fortenergi-nt00-145-s", "pfy-sg-fortenergi-nt00-145-m", "pfy-sg-fortenergi-nt00-145-l", "pfy-sg-fortenergi-nt00-145-xl", "pfy-sg-fortenergi-nt01-145-s", "pfy-sg-fortenergi-nt01-145-m", "pfy-sg-fortenergi-nt01-145-l", "pfy-sg-fortenergi-nt01-145-xl", "pfy-sg-fortenergi-nt02-145-s", "pfy-sg-fortenergi-nt02-145-m", "pfy-sg-fortenergi-nt02-145-l", "pfy-sg-fortenergi-nt02-145-xl", "pfy-sg-fortenergi-nt03-145-s", "pfy-sg-fortenergi-nt03-145-m", "pfy-sg-fortenergi-nt03-145-l", "pfy-sg-fortenergi-nt03-145-xl", "pfy-sg-fortenergi-nt04-145-s", "pfy-sg-fortenergi-nt04-145-m", "pfy-sg-fortenergi-nt04-145-l", "pfy-sg-fortenergi-nt04-145-xl", "pfy-sg-fortenergi-nt05-145-s", "pfy-sg-fortenergi-nt05-145-m", "pfy-sg-fortenergi-nt05-145-l", "pfy-sg-fortenergi-nt05-145-xl", "pfy-sg-fortenergi-nt06-145-s", "pfy-sg-fortenergi-nt06-145-m", "pfy-sg-fortenergi-nt06-145-l", "pfy-sg-fortenergi-nt06-145-xl", "pfy-sg-fortenergi-nt07-145-s", "pfy-sg-fortenergi-nt07-145-m", "pfy-sg-fortenergi-nt07-145-l", "pfy-sg-fortenergi-nt07-145-xl", "pfy-sg-fortenergi-nt08-145-s", "pfy-sg-fortenergi-nt08-145-m", "pfy-sg-fortenergi-nt08-145-l", "pfy-sg-fortenergi-nt08-145-xl", "pfy-sg-fortenergi-nt09-145-s", "pfy-sg-fortenergi-nt09-145-m", "pfy-sg-fortenergi-nt09-145-l", "pfy-sg-fortenergi-nt09-145-xl", "pfy-sg-fortenergi-nt10-145-s", "pfy-sg-fortenergi-nt10-145-m", "pfy-sg-fortenergi-nt10-145-l", "pfy-sg-fortenergi-nt10-145-xl", "pfy-sg-fortenergi-nt11-145-s", "pfy-sg-fortenergi-nt11-145-m", "pfy-sg-fortenergi-nt11-145-l", "pfy-sg-fortenergi-nt11-145-xl", "pfy-sg-fortenergi-nt12-145-s", "pfy-sg-fortenergi-nt12-145-m", "pfy-sg-fortenergi-nt12-145-l", "pfy-sg-fortenergi-nt12-145-xl", "pfy-sg-fortenergi-nt13-145-s", "pfy-sg-fortenergi-nt13-145-m", "pfy-sg-fortenergi-nt13-145-l", "pfy-sg-fortenergi-nt13-145-xl", "pfy-sg-fortenergi-nt14-145-s", "pfy-sg-fortenergi-nt14-145-m", "pfy-sg-fortenergi-nt14-145-l", "pfy-sg-fortenergi-nt14-145-xl", "pfy-sg-fortenergi-nt15-145-s", "pfy-sg-fortenergi-nt15-145-m", "pfy-sg-fortenergi-nt15-145-l", "pfy-sg-fortenergi-nt15-145-xl", "pfy-sg-fortenergi-nt16-145-s", "pfy-sg-fortenergi-nt16-145-m", "pfy-sg-fortenergi-nt16-145-l", "pfy-sg-fortenergi-nt16-145-xl", "pfy-sg-fortenergi-nt17-145-s", "pfy-sg-fortenergi-nt17-145-m", "pfy-sg-fortenergi-nt17-145-l", "pfy-sg-fortenergi-nt17-145-xl", "pfy-sg-fortenergi-nt18-145-s", "pfy-sg-fortenergi-nt18-145-m", "pfy-sg-fortenergi-nt18-145-l", "pfy-sg-fortenergi-nt18-145-xl", "pfy-sg-fortenergi-nt19-145-s", "pfy-sg-fortenergi-nt19-145-m", "pfy-sg-fortenergi-nt19-145-l", "pfy-sg-fortenergi-nt19-145-xl", "pfy-sg-fortenergi-nt20-145-s", "pfy-sg-fortenergi-nt20-145-m", "pfy-sg-fortenergi-nt20-145-l", "pfy-sg-fortenergi-nt20-145-xl", "pfy-sg-fortenergi-nt21-145-s", "pfy-sg-fortenergi-nt21-145-m", "pfy-sg-fortenergi-nt21-145-l", "pfy-sg-fortenergi-nt21-145-xl", "pfy-sg-fortenergi-nt22-145-s", "pfy-sg-fortenergi-nt22-145-m", "pfy-sg-fortenergi-nt22-145-l", "pfy-sg-fortenergi-nt22-145-xl", "pfy-sg-fortenergi-nt23-145-s", "pfy-sg-fortenergi-nt23-145-m", "pfy-sg-fortenergi-nt23-145-l", "pfy-sg-fortenergi-nt23-145-xl", "pfy-sg-fortenergi-nt24-145-s", "pfy-sg-fortenergi-nt24-145-m", "pfy-sg-fortenergi-nt24-145-l", "pfy-sg-fortenergi-nt24-145-xl", "pfy-sg-fortenergi-nt25-145-s", "pfy-sg-fortenergi-nt25-145-m", "pfy-sg-fortenergi-nt25-145-l", "pfy-sg-fortenergi-nt25-145-xl", "pfy-sg-fortenergi-nt26-145-s", "pfy-sg-fortenergi-nt26-145-m", "pfy-sg-fortenergi-nt26-145-l", "pfy-sg-fortenergi-nt26-145-xl", "pfy-sg-fortenergi-nt27-145-s", "pfy-sg-fortenergi-nt27-145-m", "pfy-sg-fortenergi-nt27-145-l", "pfy-sg-fortenergi-nt27-145-xl", "pfy-sg-fortenergi-nt28-145-s", "pfy-sg-fortenergi-nt28-145-m", "pfy-sg-fortenergi-nt28-145-l", "pfy-sg-fortenergi-nt28-145-xl", "pfy-sg-fortenergi-nt29-145-s", "pfy-sg-fortenergi-nt29-145-m", "pfy-sg-fortenergi-nt29-145-l", "pfy-sg-fortenergi-nt29-145-xl", "pfy-sg-fortenergi-nt30-145-s", "pfy-sg-fortenergi-nt30-145-m", "pfy-sg-fortenergi-nt30-145-l", "pfy-sg-fortenergi-nt30-145-xl", "pfy-sg-fortenergi-nt31-145-s", "pfy-sg-fortenergi-nt31-145-m", "pfy-sg-fortenergi-nt31-145-l", "pfy-sg-fortenergi-nt31-145-xl", "pfy-sg-fortenergi-nt32-145-s", "pfy-sg-fortenergi-nt32-145-m", "pfy-sg-fortenergi-nt32-145-l", "pfy-sg-fortenergi-nt32-145-xl", "pfy-sg-fortenergi-nt33-145-s", "pfy-sg-fortenergi-nt33-145-m", "pfy-sg-fortenergi-nt33-145-l", "pfy-sg-fortenergi-nt33-145-xl", "pfy-sg-fortenergi-nt34-145-s", "pfy-sg-fortenergi-nt34-145-m", "pfy-sg-fortenergi-nt34-145-l", "pfy-sg-fortenergi-nt34-145-xl", "pfy-sg-fortenergi-nt35-145-s", "pfy-sg-fortenergi-nt35-145-m", "pfy-sg-fortenergi-nt35-145-l", "pfy-sg-fortenergi-nt35-145-xl", "pfy-sg-fortenergi-nt36-145-s", "pfy-sg-fortenergi-nt36-145-m", "pfy-sg-fortenergi-nt36-145-l", "pfy-sg-fortenergi-nt36-145-xl", "pfy-sg-fortenergi-nt37-145-s", "pfy-sg-fortenergi-nt37-145-m", "pfy-sg-fortenergi-nt37-145-l", "pfy-sg-fortenergi-nt37-145-xl", "pfy-sg-fortenergi-nt38-145-s", "pfy-sg-fortenergi-nt38-145-m", "pfy-sg-fortenergi-nt38-145-l", "pfy-sg-fortenergi-nt38-145-xl", "pfy-sg-fortenergi-nt39-145-s", "pfy-sg-fortenergi-nt39-145-m", "pfy-sg-fortenergi-nt39-145-l", "pfy-sg-fortenergi-nt39-145-xl", "pfy-sg-fortenergi-nt40-145-s", "pfy-sg-fortenergi-nt40-145-m", "pfy-sg-fortenergi-nt40-145-l", "pfy-sg-fortenergi-nt40-145-xl", "pfy-sg-fortenergi-nt41-145-s", "pfy-sg-fortenergi-nt41-145-m", "pfy-sg-fortenergi-nt41-145-l", "pfy-sg-fortenergi-nt41-145-xl", "pfy-sg-fortenergi-nt42-145-s", "pfy-sg-fortenergi-nt42-145-m", "pfy-sg-fortenergi-nt42-145-l", "pfy-sg-fortenergi-nt42-145-xl", "pfy-sg-fortenergi-nt43-145-s", "pfy-sg-fortenergi-nt43-145-m", "pfy-sg-fortenergi-nt43-145-l", "pfy-sg-fortenergi-nt43-145-xl", "pfy-sg-fortenergi-nt44-145-s", "pfy-sg-fortenergi-nt44-145-m", "pfy-sg-fortenergi-nt44-145-l", "pfy-sg-fortenergi-nt44-145-xl", "pfy-sg-fortenergi-nt45-145-s", "pfy-sg-fortenergi-nt45-145-m", "pfy-sg-fortenergi-nt45-145-l", "pfy-sg-fortenergi-nt45-145-xl", "pfy-sg-fortenergi-nt46-145-s", "pfy-sg-fortenergi-nt46-145-m", "pfy-sg-fortenergi-nt46-145-l", "pfy-sg-fortenergi-nt46-145-xl", "pfy-sg-fortenergi-nt47-145-s", "pfy-sg-fortenergi-nt47-145-m", "pfy-sg-fortenergi-nt47-145-l", "pfy-sg-fortenergi-nt47-145-xl", "pfy-sg-fortenergi-nt48-145-s", "pfy-sg-fortenergi-nt48-145-m", "pfy-sg-fortenergi-nt48-145-l", "pfy-sg-fortenergi-nt48-145-xl", "pfy-sg-fortenergi-nt49-145-s", "pfy-sg-fortenergi-nt49-145-m", "pfy-sg-fortenergi-nt49-145-l", "pfy-sg-fortenergi-nt49-145-xl", "pfy-sg-fortenergi-nt50-145-s", "pfy-sg-fortenergi-nt50-145-m", "pfy-sg-fortenergi-nt50-145-l", "pfy-sg-fortenergi-nt50-145-xl", "pfy-sg-fortenergi-nt51-145-s", "pfy-sg-fortenergi-nt51-145-m", "pfy-sg-fortenergi-nt51-145-l", "pfy-sg-fortenergi-nt51-145-xl", "pfy-sg-fortenergi-nt52-145-s", "pfy-sg-fortenergi-nt52-145-m", "pfy-sg-fortenergi-nt52-145-l", "pfy-sg-fortenergi-nt52-145-xl", "pfy-sg-fortenergi-nt53-145-s", "pfy-sg-fortenergi-nt53-145-m", "pfy-sg-fortenergi-nt53-145-l", "pfy-sg-fortenergi-nt53-145-xl", "pfy-sg-fortenergi-nt54-145-s", "pfy-sg-fortenergi-nt54-145-m", "pfy-sg-fortenergi-nt54-145-l", "pfy-sg-fortenergi-nt54-145-xl", "pfy-sg-fortenergi-nt55-145-s", "pfy-sg-fortenergi-nt55-145-m", "pfy-sg-fortenergi-nt55-145-l", "pfy-sg-fortenergi-nt55-145-xl", "pfy-sg-fortenergi-nt56-145-s", "pfy-sg-fortenergi-nt56-145-m", "pfy-sg-fortenergi-nt56-145-l", "pfy-sg-fortenergi-nt56-145-xl", "pfy-sg-fortenergi-nt57-145-s", "pfy-sg-fortenergi-nt57-145-m", "pfy-sg-fortenergi-nt57-145-l", "pfy-sg-fortenergi-nt57-145-xl", "pfy-sg-fortenergi-nt58-145-s", "pfy-sg-fortenergi-nt58-145-m", "pfy-sg-fortenergi-nt58-145-l", "pfy-sg-fortenergi-nt58-145-xl", "pfy-sg-fortenergi-nt59-145-s", "pfy-sg-fortenergi-nt59-145-m", "pfy-sg-fortenergi-nt59-145-l", "pfy-sg-fortenergi-nt59-145-xl", "pfy-sg-fortenergi-nt60-145-s", "pfy-sg-fortenergi-nt60-145-m", "pfy-sg-fortenergi-nt60-145-l", "pfy-sg-fortenergi-nt60-145-xl", "pfy-sg-fortenergi-nt61-145-s", "pfy-sg-fortenergi-nt61-145-m", "pfy-sg-fortenergi-nt61-145-l", "pfy-sg-fortenergi-nt61-145-xl", "pfy-sg-fortenergi-nt62-145-s", "pfy-sg-fortenergi-nt62-145-m", "pfy-sg-fortenergi-nt62-145-l", "pfy-sg-fortenergi-nt62-145-xl", "pfy-sg-fortenergi-nt63-145-s", "pfy-sg-fortenergi-nt63-145-m", "pfy-sg-fortenergi-nt63-145-l", "pfy-sg-fortenergi-nt63-145-xl", "pfy-sg-fortenergi-nt64-145-s", "pfy-sg-fortenergi-nt64-145-m", "pfy-sg-fortenergi-nt64-145-l", "pfy-sg-fortenergi-nt64-145-xl", "pfy-sg-fortenergi-nt65-145-s", "pfy-sg-fortenergi-nt65-145-m", "pfy-sg-fortenergi-nt65-145-l", "pfy-sg-fortenergi-nt65-145-xl", "pfy-sg-fortenergi-nt66-145-s", "pfy-sg-fortenergi-nt66-145-m", "pfy-sg-fortenergi-nt66-145-l", "pfy-sg-fortenergi-nt66-145-xl", "pfy-sg-fortenergi-nt67-145-s", "pfy-sg-fortenergi-nt67-145-m", "pfy-sg-fortenergi-nt67-145-l", "pfy-sg-fortenergi-nt67-145-xl", "pfy-sg-fortenergi-nt68-145-s", "pfy-sg-fortenergi-nt68-145-m", "pfy-sg-fortenergi-nt68-145-l", "pfy-sg-fortenergi-nt68-145-xl", "pfy-sg-fortenergi-nt69-145-s", "pfy-sg-fortenergi-nt69-145-m", "pfy-sg-fortenergi-nt69-145-l", "pfy-sg-fortenergi-nt69-145-xl", "pfy-sg-fortenergi-nt70-145-s", "pfy-sg-fortenergi-nt70-145-m", "pfy-sg-fortenergi-nt70-145-l", "pfy-sg-fortenergi-nt70-145-xl", "pfy-sg-fortenergi-nt71-145-s", "pfy-sg-fortenergi-nt71-145-m", "pfy-sg-fortenergi-nt71-145-l", "pfy-sg-fortenergi-nt71-145-xl", "pfy-sg-fortenergi-nt72-145-s", "pfy-sg-fortenergi-nt72-145-m", "pfy-sg-fortenergi-nt72-145-l", "pfy-sg-fortenergi-nt72-145-xl", "pfy-sg-fortenergi-nt73-145-s", "pfy-sg-fortenergi-nt73-145-m", "pfy-sg-fortenergi-nt73-145-l", "pfy-sg-fortenergi-nt73-145-xl", "pfy-sg-fortenergi-nt74-145-s", "pfy-sg-fortenergi-nt74-145-m", "pfy-sg-fortenergi-nt74-145-l", "pfy-sg-fortenergi-nt74-145-xl", "pfy-sg-fortenergi-nt75-145-s", "pfy-sg-fortenergi-nt75-145-m", "pfy-sg-fortenergi-nt75-145-l", "pfy-sg-fortenergi-nt75-145-xl", "16A32C7A-7B78-4F11-A20E-C902A593A2AA", "CJYDQTJM00978", "F1B26962-F15C-41B6-A6BB-438B9FB64108", "CJYDQTJM00353", "57ABED3A-819B-4E4D-A892-862DC3731868", "CJNSFJST00093", "076AEC91-B168-4EFC-9E38-21C4C8670366", "CJYDQTJM00076", "1568108965530587136", "CJNS1559965", "0C0F1112-AA16-4AF9-83A9-69B607179034", "CJJJJFMJ00021", "1404273426855759872", "CJJT1172973", "155159E9-2F95-4D47-BC60-D1D15764670E", "CJNSFJST00012", "1357565468990377984", "CJJT1006966", "81C6A27F-A06D-4C22-BB40-840578FC6DFD", "CJYDQTJM00231", "2501030624321600500", "CJYD2260019", "1574309307528138752", "CJNS1572882", "2410150955481604000", "CJYD2160657", "7C41B9C7-5B4C-45E0-AD05-CF9B528ECE8B", "CJJJJFMJ00270"]);
  function certified(item) { return !NORDIC_CERT_ONLY || [item.externalId, item.cjPid, item.id, item.sku].some(v => v != null && NORDIC_CERTIFIED.has(String(v))); }
  function storefrontItem() {
    return item => Boolean(item && item.image && certified(item));
  }

  /** One grid with every supplier (fixed order); only the very same product (supplier + id) is listed once. */
  function storefrontList() {
    const seen = new Set();
    const out = [];
    SOURCE_ORDER.forEach(key => {
      (window.nordicCatalogs[key] || []).forEach(item => {
        const k = key + "|" + String(item.externalId || item.id);
        if (seen.has(k)) return;
        seen.add(k);
        out.push(item);
      });
    });
    return groupPrintifySizes(out);
  }

  /* 2026-12-09 (Willy): one card per Printify garment. Printify rows are one per size (same printifyProductId, own
     printifyVariantId + signed quote). They are shown as ONE grid card; printify-sizes.js lets the customer choose
     size (and colour, if the same product has several) and puts the chosen size row itself in the cart, so checkout
     still sends that size's own variant and quote. The card has no quote of its own and can never be checked out. */
  const PFY_CARD_BASE = 6000000000000000;
  function pfyCardId(pid) { let h = 2166136261; const t = String(pid); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return PFY_CARD_BASE + h; }
  function pfySplit(name) {
    const noSize = String(name || "").replace(/\s+·\s+[^·]+$/, "");
    const at = noSize.lastIndexOf(" – ");
    return at > 0 ? { base: noSize.slice(0, at), color: noSize.slice(at + 3), noSize } : { base: noSize, color: "", noSize };
  }
  window.nordicPrintifyGroups = {};
  function groupPrintifySizes(list) {
    const byPid = new Map();
    list.forEach(item => {
      if (item && item.provider === "printify" && item.printifyProductId && item.size) {
        if (!byPid.has(item.printifyProductId)) byPid.set(item.printifyProductId, []);
        byPid.get(item.printifyProductId).push(item);
      }
    });
    const groups = {};
    const cardFor = new Map();
    byPid.forEach((rows, pid) => {
      if (rows.length < 2) return;
      rows.forEach(r => { r.pfsColor = pfySplit(r.name).color; });
      const colors = [];
      rows.forEach(r => { if (!colors.includes(r.pfsColor)) colors.push(r.pfsColor); });
      const first = rows[0];
      const parts = pfySplit(first.name);
      const id = pfyCardId(pid);
      const card = { ...first, id, name: colors.length > 1 ? parts.base : parts.noSize, quote: "", externalId: "pfy-card:" + pid, sku: "", size: "", pfyCard: true };
      groups[String(id)] = { id, pid, name: card.name, image: first.image, colors, rows };
      cardFor.set(pid, card);
    });
    window.nordicPrintifyGroups = groups;
    if (!cardFor.size) return list;
    const out = [];
    const placed = new Set();
    list.forEach(item => {
      const card = item && item.provider === "printify" && item.size ? cardFor.get(item.printifyProductId) : null;
      if (!card) { out.push(item); return; }
      if (placed.has(card.id)) return;
      placed.add(card.id);
      out.push(card);
    });
    /* add(cardId) from any other code path opens the size chooser instead of adding the card. */
    try {
      if (typeof add === "function" && !add.pfyWrapped) {
        const nativeAdd = add;
        const wrapped = function (id) {
          if (window.nordicPrintifyGroups[String(id)] && typeof window.nordicOpenSizePicker === "function") return window.nordicOpenSizePicker(id, { mode: "add" });
          if (window.nordicPrintifyGroups[String(id)]) return; /* never put the card itself in the cart */
          return nativeAdd.apply(this, arguments);
        };
        wrapped.pfyWrapped = true;
        window.nordicPrintifyNativeAdd = nativeAdd;
        window.add = wrapped;
      }
    } catch (_) {}
    return out;
  }

  function applyStorefront() {
    const list = withCrossCatalogFind(storefrontList());
    window.nordicActiveSupplier = "all";
    if (typeof products !== "undefined") {
      try { products = list; } catch (_) { window.products = list; }
    } else {
      window.products = list;
    }
    if (typeof data !== "undefined") {
      try {
        const toData = x => ({ id: x.id, n: x.name, c: x.cat, p: x.base, image: x.image, sku: x.sku, provider: x.provider, brand: x.brand });
        data = withCrossCatalogFind(list.map(toData), toData);
      } catch (_) {}
    }
    /* Keep the customer's chosen category filter while more products arrive (reset only if it no longer exists). */
    const cats = new Set(list.map(x => x.cat));
    if (typeof filter !== "undefined") { try { if (filter !== "All" && filter !== "Todos" && !cats.has(filter)) filter = "All"; } catch (_) {} }
    if (typeof f !== "undefined") { try { if (f !== "All" && !cats.has(f)) f = "All"; } catch (_) {} }
    if (typeof renderFilters === "function") renderFilters();
    else if (typeof rf === "function") rf();
    if (typeof renderProducts === "function") renderProducts();
    else if (typeof rp === "function") rp();
    if (typeof renderCart === "function") renderCart();
    else if (typeof rc === "function") rc();
    /* Re-apply a chosen sort order (commerce-runtime.js) to the appended products. */
    const sort = document.getElementById("nordicProductSort");
    if (sort && sort.value && sort.value !== "featured") sort.dispatchEvent(new Event("change"));
    setStatus("all · " + list.length, list.length > 0);
    try { window.dispatchEvent(new Event("nordic:catalog-updated")); } catch (_) {}
    return list;
  }

  window.setNordicSupplier = function () { return applyStorefront(); };

  window.loadNordicCatalog = async function (config) {
    const cfg = config || {};
    const category = cfg.category || "General";
    const query = cfg.query || "";
    const keep = storefrontItem();
    const loaders = {
      cj: cfg.cj === false ? Promise.resolve([]) : loadCjSelected(cfg), // store opted out of CJ: no request
      printify: loadPodCatalog("printify", category, query),
      gelato: loadPodCatalog("gelato", category, query),
      printful: loadPodCatalog("printful", category, query)
    };
    window.nordicCatalogs = { cj: [], printify: [], gelato: [], printful: [] };
    /* Render each supplier as soon as it answers (or falls back after its timeout). */
    const settle = key => loaders[key]
      .catch(() => [])
      .then(list => {
        window.nordicCatalogs[key] = (Array.isArray(list) ? list : [])
          .map(item => { const cat = catLabel(item, key, cfg); return { ...item, cat, tag: cat }; })
          .filter(keep);
        applyStorefront();
      });
    const background = SOURCE_ORDER.filter(key => BACKGROUND_SOURCES.includes(key)).map(settle);
    /* Search, saved cart and checkout start once the fast sources are in; background sources are added later. */
    await Promise.allSettled(SOURCE_ORDER.filter(key => !BACKGROUND_SOURCES.includes(key)).map(settle));
    const active = applyStorefront();
    window.nordicCatalogReady = true;
    try { window.dispatchEvent(new Event("nordic:catalog-ready")); } catch (_) {}
    if (!active.length) setStatus("local catalog, suppliers pending", false);
    Promise.allSettled(background).then(() => {
      applyStorefront();
      window.nordicCatalogComplete = true;
      try { window.dispatchEvent(new Event("nordic:catalog-complete")); } catch (_) {}
    });
    return active;
  };

  /* Kept for compatibility with older pages; supplier sourcing status is internal and no longer shown. */
  window.showGermanDropStatus = function () {};
})();
