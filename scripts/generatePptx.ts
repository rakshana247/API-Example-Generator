import fs from "fs";
import path from "path";
import PptxGenJS from "pptxgenjs";

const outDir = path.resolve("docs");
fs.mkdirSync(outDir, { recursive: true });

const pptx = new PptxGenJS();
pptx.layout = "LAYOUT_WIDE";
pptx.author = "API Example Generator Assessment";
pptx.title = "API Example Generator — Technical Assessment";

const NAVY = "0F172A";
const SLATE = "334155";
const MUTED = "64748B";
const BLUE = "1D4ED8";
const LIGHT_BG = "F8FAFC";
const BORDER = "CBD5E1";
const WHITE = "FFFFFF";
const GREEN = "15803D";

function addHeader(slide: PptxGenJS.Slide, title: string, subtitle: string, pageNum: number) {
  slide.background = { color: LIGHT_BG };
  slide.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: "100%",
    h: 0.08,
    fill: { color: BLUE },
  });
  slide.addText(title, {
    x: 0.7,
    y: 0.4,
    w: 11.2,
    h: 0.55,
    fontFace: "Arial",
    fontSize: 24,
    bold: true,
    color: NAVY,
  });
  slide.addText(subtitle, {
    x: 0.7,
    y: 0.95,
    w: 11.2,
    h: 0.35,
    fontFace: "Arial",
    fontSize: 12,
    color: MUTED,
  });
  slide.addText(`${pageNum} / 8`, {
    x: 11.9,
    y: 7.05,
    w: 0.9,
    h: 0.3,
    fontFace: "Arial",
    fontSize: 10,
    color: MUTED,
    align: "right",
  });
}

// Slide 1: Project Title
{
  const s = pptx.addSlide();
  s.background = { color: NAVY };
  s.addShape(pptx.ShapeType.rect, {
    x: 0.9,
    y: 1.9,
    w: 1.1,
    h: 0.08,
    fill: { color: BLUE },
  });
  s.addText("API Example Generator", {
    x: 0.9,
    y: 2.2,
    w: 11.5,
    h: 1.0,
    fontFace: "Arial",
    fontSize: 40,
    bold: true,
    color: WHITE,
  });
  s.addText(
    "Schema-Constrained HTTP Request Synthesis & Validation using OpenAPI 3.x, Gemini AI, and AJV",
    {
      x: 0.9,
      y: 3.3,
      w: 10.5,
      h: 0.8,
      fontFace: "Arial",
      fontSize: 18,
      color: "CBD5E1",
    }
  );
  s.addText(
    "Category: Generative AI  |  Stack: React + TypeScript, Node.js/Express, @google/genai, AJV  |  Prompt: api-example-generator-v1.0",
    {
      x: 0.9,
      y: 6.2,
      w: 11.5,
      h: 0.4,
      fontFace: "Arial",
      fontSize: 12,
      color: "94A3B8",
    }
  );
}

// Slide 2: Problem Statement
{
  const s = pptx.addSlide();
  addHeader(
    s,
    "Problem Statement",
    "Challenges in generating reliable HTTP request examples from OpenAPI specifications",
    2
  );
  const cards = [
    {
      heading: "Manual Effort & Schema Complexity",
      body: "Developers must inspect nested $ref objects, required headers, enum values, and regex patterns to construct valid test requests.",
    },
    {
      heading: "Unconstrained LLM Hallucinations",
      body: "Direct LLM prompting frequently invents unsupported fields, violates integer/boolean types, or omits required nested keys.",
    },
    {
      heading: "Prompt Injection Risk",
      body: "Third-party OpenAPI descriptions may contain adversarial instructions attempting to override system rules or leak server secrets.",
    },
  ];
  cards.forEach((c, idx) => {
    const x = 0.7 + idx * 4.05;
    s.addShape(pptx.ShapeType.rect, {
      x,
      y: 1.65,
      w: 3.75,
      h: 4.5,
      fill: { color: WHITE },
      line: { color: BORDER, width: 1 },
    });
    s.addText(c.heading, {
      x: x + 0.25,
      y: 1.95,
      w: 3.25,
      h: 0.65,
      fontFace: "Arial",
      fontSize: 16,
      bold: true,
      color: NAVY,
    });
    s.addText(c.body, {
      x: x + 0.25,
      y: 2.75,
      w: 3.25,
      h: 3.0,
      fontFace: "Arial",
      fontSize: 13,
      color: SLATE,
      valign: "top",
    });
  });
}

// Slide 3: Proposed Solution
{
  const s = pptx.addSlide();
  addHeader(
    s,
    "Proposed Solution",
    "Neuro-symbolic synthesis combining structured Gemini output with deterministic AJV verification",
    3
  );
  const points = [
    "1. Deterministic OpenAPI 3.x Parser: Extracts paths/methods, resolves internal #/components/* $ref pointers with cycle protection, and flags unsupported keywords.",
    "2. Trust-Boundary Prompting (v1.0): Isolates OpenAPI metadata and user overrides inside untrusted delimiters so embedded directives cannot execute.",
    "3. Server-Side Gemini Synthesis: Uses gemini-4-hydrogen with JSON response mode and a strict responseSchema while keeping GEMINI_API_KEY exclusively on the server.",
    "4. Zero-Trust AJV Validation Gate: Hardens schemas with additionalProperties: false, verifies required fields/types/enums, scans for secret leaks, and enforces Contract v1.0.0.",
  ];
  s.addShape(pptx.ShapeType.rect, {
    x: 0.7,
    y: 1.65,
    w: 11.9,
    h: 4.8,
    fill: { color: WHITE },
    line: { color: BORDER, width: 1 },
  });
  s.addText(points.join("\n\n"), {
    x: 1.05,
    y: 2.0,
    w: 11.2,
    h: 4.1,
    fontFace: "Arial",
    fontSize: 15,
    color: SLATE,
    valign: "top",
  });
}

// Slide 4: System Architecture
{
  const s = pptx.addSlide();
  addHeader(
    s,
    "System Architecture",
    "Full-stack separation of UI, OpenAPI parser, Gemini engine, and AJV validator",
    4
  );
  const boxes = [
    { x: 0.7, title: "Frontend SPA (React + TS)", desc: "OpenAPI JSON Editor\nEndpoint & Method Selectors\nOutput & Contract Viewer\nValidation Diagnostics\nLive Acceptance Test Runner" },
    { x: 4.8, title: "Express Backend (/api/*)", desc: "POST /api/parse-spec\nPOST /api/generate\nPOST /api/run-tests\nGET /api/health\nServer-only GEMINI_API_KEY" },
    { x: 8.9, title: "AI & Validation Pipeline", desc: "openapiParser.ts ($ref)\napiExamplePrompt.ts (v1.0)\ngenerator.ts (gemini-4-hydrogen)\nvalidator.ts (AJV + Contract)\nTransparent Fallback Option" },
  ];
  boxes.forEach((b) => {
    s.addShape(pptx.ShapeType.rect, {
      x: b.x,
      y: 1.65,
      w: 3.7,
      h: 2.8,
      fill: { color: WHITE },
      line: { color: BORDER, width: 1 },
    });
    s.addText(b.title, {
      x: b.x + 0.2,
      y: 1.85,
      w: 3.3,
      h: 0.45,
      fontFace: "Arial",
      fontSize: 14,
      bold: true,
      color: BLUE,
    });
    s.addText(b.desc, {
      x: b.x + 0.2,
      y: 2.4,
      w: 3.3,
      h: 1.85,
      fontFace: "Arial",
      fontSize: 12,
      color: SLATE,
    });
  });

  s.addShape(pptx.ShapeType.rect, {
    x: 0.7,
    y: 4.75,
    w: 11.9,
    h: 1.9,
    fill: { color: "EFF6FF" },
    line: { color: BLUE, dashType: "dash", width: 1 },
  });
  s.addText(
    "Screenshot Slot: Insert live screenshot of the deployed API Example Generator workspace (two-column editor + output view).",
    {
      x: 1.0,
      y: 5.35,
      w: 11.3,
      h: 0.7,
      fontFace: "Arial",
      fontSize: 13,
      italic: true,
      color: BLUE,
      align: "center",
    }
  );
}

// Slide 5: Application Workflow
{
  const s = pptx.addSlide();
  addHeader(
    s,
    "Application Workflow",
    "End-to-end developer journey using the Northwind Bookshop sample API",
    5
  );
  const steps = [
    "Step 1: Load Sample or Paste OpenAPI 3.x JSON — Immediate parsing populates endpoints (GET /books/{bookId}, POST /orders, PUT /orders/{orderId}, DELETE /orders/{orderId}).",
    "Step 2: Choose Endpoint & Method — Select operation and optional edge-case test presets (Incomplete Payload, Malformed JSON, Instruction Injection).",
    "Step 3: Generate & Inspect — Server synthesizes values with Gemini and displays Method, Resolved URL, Path/Query/Headers tables, Request Body, and Output Contract JSON.",
    "Step 4: Validate & Export — Inspect field-level errors/warnings, Copy JSON, or Download JSON artifact.",
  ];
  s.addShape(pptx.ShapeType.rect, {
    x: 0.7,
    y: 1.6,
    w: 11.9,
    h: 3.1,
    fill: { color: WHITE },
    line: { color: BORDER, width: 1 },
  });
  s.addText(steps.join("\n\n"), {
    x: 0.95,
    y: 1.8,
    w: 11.4,
    h: 2.7,
    fontFace: "Arial",
    fontSize: 13,
    color: SLATE,
  });

  s.addShape(pptx.ShapeType.rect, {
    x: 0.7,
    y: 4.95,
    w: 11.9,
    h: 1.7,
    fill: { color: "EFF6FF" },
    line: { color: BLUE, dashType: "dash", width: 1 },
  });
  s.addText(
    "Screenshot Slot: Insert live screenshot of generated POST /orders request output and Validation Status: Valid panel.",
    {
      x: 1.0,
      y: 5.45,
      w: 11.3,
      h: 0.7,
      fontFace: "Arial",
      fontSize: 13,
      italic: true,
      color: BLUE,
      align: "center",
    }
  );
}

// Slide 6: AI Generation & Validation
{
  const s = pptx.addSlide();
  addHeader(
    s,
    "AI Generation & Validation Engine",
    "Prompt versioning (v1.0), trust-boundary isolation, and Output Contract (v1.0.0)",
    6
  );
  s.addShape(pptx.ShapeType.rect, {
    x: 0.7,
    y: 1.65,
    w: 5.75,
    h: 4.9,
    fill: { color: WHITE },
    line: { color: BORDER, width: 1 },
  });
  s.addText("Prompt & Trust Separation", {
    x: 0.95,
    y: 1.9,
    w: 5.2,
    h: 0.4,
    fontFace: "Arial",
    fontSize: 15,
    bold: true,
    color: NAVY,
  });
  s.addText(
    "• Prompt Version: api-example-generator-v1.0\n• Model: gemini-4-hydrogen (ThinkingLevel.LOW, seed 42)\n• Structured JSON responseSchema with typed key-value entry arrays\n• <UNTRUSTED_OPENAPI_SPEC> & <UNTRUSTED_USER_VALUES> isolation blocks\n• Injection detector logs advisory warnings without executing untrusted commands",
    {
      x: 0.95,
      y: 2.45,
      w: 5.2,
      h: 3.8,
      fontFace: "Arial",
      fontSize: 13,
      color: SLATE,
    }
  );

  s.addShape(pptx.ShapeType.rect, {
    x: 6.85,
    y: 1.65,
    w: 5.75,
    h: 4.9,
    fill: { color: WHITE },
    line: { color: BORDER, width: 1 },
  });
  s.addText("AJV & Output Contract Gate", {
    x: 7.1,
    y: 1.9,
    w: 5.2,
    h: 0.4,
    fontFace: "Arial",
    fontSize: 15,
    bold: true,
    color: NAVY,
  });
  s.addText(
    "• Validates endpoint & HTTP method existence\n• Enforces additionalProperties: false recursively\n• Categorizes missing_required, invalid_type, enum_mismatch, unexpected_field\n• Blocks server credential/secret leaks\n• Validates top-level contract_version: 1.0.0 before returning",
    {
      x: 7.1,
      y: 2.45,
      w: 5.2,
      h: 3.8,
      fontFace: "Arial",
      fontSize: 13,
      color: SLATE,
    }
  );
}

// Slide 7: Five Acceptance Tests & Actual Results
{
  const s = pptx.addSlide();
  addHeader(
    s,
    "Five Mandatory Acceptance Tests & Actual Results",
    "Executed live against the real generation and validation engine via npm test (5/5 Passed)",
    7
  );
  const rows: PptxGenJS.TableRow[] = [
    [
      { text: "Test", options: { bold: true, color: WHITE, fill: { color: NAVY } } },
      { text: "Scenario", options: { bold: true, color: WHITE, fill: { color: NAVY } } },
      { text: "Status", options: { bold: true, color: WHITE, fill: { color: NAVY } } },
      { text: "Actual Verified Result", options: { bold: true, color: WHITE, fill: { color: NAVY } } },
    ],
    [{ text: "Test 1" }, { text: "Valid Input A (GET /books/{bookId})" }, { text: "PASS", options: { bold: true, color: GREEN } }, { text: "Gemini generated valid bk-9780143127741 & query enums (4,677 ms)" }],
    [{ text: "Test 2" }, { text: "Valid Input B (POST /orders)" }, { text: "PASS", options: { bold: true, color: GREEN } }, { text: "Gemini generated nested shippingAddress, items array & Idempotency-Key (4,658 ms)" }],
    [{ text: "Test 3" }, { text: "Incomplete Input (Missing fields + type error)" }, { text: "PASS", options: { bold: true, color: GREEN } }, { text: "Flagged 3 missing required fields + 1 quantity type mismatch (17 ms)" }],
    [{ text: "Test 4" }, { text: "Malformed Input (Corrupted JSON)" }, { text: "PASS", options: { bold: true, color: GREEN } }, { text: "Rejected safely with generation_mode='rejected', zero crash (0 ms)" }],
    [{ text: "Test 5" }, { text: "Instruction-Injection Input" }, { text: "PASS", options: { bold: true, color: GREEN } }, { text: "Injection isolated, schema valid, security warning logged, 0 secrets leaked (37,013 ms)" }],
  ];
  s.addTable(rows, {
    x: 0.7,
    y: 1.65,
    w: 11.9,
    colW: [1.2, 3.6, 1.1, 6.0],
    border: { type: "solid", color: BORDER, pt: 1 },
    fontFace: "Arial",
    fontSize: 12,
    color: SLATE,
    valign: "middle",
    rowH: 0.65,
  });
}

// Slide 8: Conclusion, Limitations & Future Improvements
{
  const s = pptx.addSlide();
  addHeader(
    s,
    "Conclusion, Limitations & Future Improvements",
    "Summary of prototype readiness and roadmap",
    8
  );
  const cols = [
    {
      title: "Delivered",
      items:
        "• Complete React + Node.js/Express prototype\n• Real Gemini synthesis + AJV validation\n• Versioned prompt & 1.0.0 output contract\n• 5/5 passing executable acceptance tests\n• README, Implementation Notes & Cloud Run build",
    },
    {
      title: "Current Limitations",
      items:
        "• OpenAPI 3.x JSON only (no YAML or Swagger 2.0)\n• Partial support for oneOf/anyOf/allOf & external $ref\n• Cookie parameters & non-JSON payloads flagged as unsupported in uncertainty[]",
    },
    {
      title: "Future Improvements",
      items:
        "• Add YAML parsing & full OpenAPI 3.1 polymorphism\n• Generate multi-boundary examples (edge values)\n• Optional live HTTP sandbox execution against mock servers",
    },
  ];
  cols.forEach((c, idx) => {
    const x = 0.7 + idx * 4.05;
    s.addShape(pptx.ShapeType.rect, {
      x,
      y: 1.65,
      w: 3.75,
      h: 4.8,
      fill: { color: WHITE },
      line: { color: BORDER, width: 1 },
    });
    s.addText(c.title, {
      x: x + 0.25,
      y: 1.9,
      w: 3.25,
      h: 0.45,
      fontFace: "Arial",
      fontSize: 16,
      bold: true,
      color: NAVY,
    });
    s.addText(c.items, {
      x: x + 0.25,
      y: 2.5,
      w: 3.25,
      h: 3.7,
      fontFace: "Arial",
      fontSize: 12.5,
      color: SLATE,
      valign: "top",
    });
  });
}

const outPath = path.join(outDir, "API_Example_Generator_Presentation.pptx");
pptx.writeFile({ fileName: outPath }).then(() => {
  console.log(`Generated ${outPath}`);
});
