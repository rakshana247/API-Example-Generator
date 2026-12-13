import bookshopSpec from "../samples/bookshop-openapi.json" with { type: "json" };

export const SAMPLE_BOOKSHOP_SPEC = bookshopSpec;
export const SAMPLE_BOOKSHOP_JSON = JSON.stringify(bookshopSpec, null, 2);
