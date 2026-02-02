import express from "express";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = Number(process.env.PORT) || 3000;
const plannerSeedUrl = process.env.PLANNER_SEED_URL;
const scorecardIngestKey = process.env.SCORECARD_INGEST_KEY;
const distPath = path.resolve(__dirname, "..", "dist");
const indexPath = path.join(distPath, "index.html");
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

app.use(express.json());

app.get("/api/health", (_request, response) => {
  response.json({ ok: true });
});

app.post("/api/leads", (request, response) => {
  const { email, answers, ...rest } = request.body ?? {};

  if (typeof email !== "string" || !emailRegex.test(email)) {
    response.status(400).json({ ok: false, error: "Valid email is required." });
    return;
  }

  if (answers !== undefined) {
    if (
      !Array.isArray(answers) ||
      answers.length !== 12 ||
      !answers.every((answer) => typeof answer === "number")
    ) {
      response
        .status(400)
        .json({ ok: false, error: "Answers must be an array of 12 numbers." });
      return;
    }
  }

  console.log("New lead submission:", {
    email,
    answers,
    ...rest,
  });

  response.json({ ok: true, leadId: randomUUID() });
});

app.post("/api/action-plan/pdf", (_request, response) => {
  response.json({ ok: true, message: "PDF generation not implemented yet" });
});

app.post("/api/planner/seed", async (request, response) => {
  if (!plannerSeedUrl) {
    console.warn("[Planner Seed] PLANNER_SEED_URL not configured");
    response.status(503).json({
      ok: false,
      error: "Planner integration not configured",
    });
    return;
  }

  if (!scorecardIngestKey) {
    console.warn("[Planner Seed] SCORECARD_INGEST_KEY not configured");
    response.status(503).json({
      ok: false,
      error: "Planner integration not configured",
    });
    return;
  }

  const payload = request.body;

  if (!payload || !payload.source || !payload.routeTag) {
    response.status(400).json({
      ok: false,
      error: "Invalid scorecard payload",
    });
    return;
  }

  const sourceDomain = request.get("origin") || request.get("host") || "unknown";

  const seedPayload = {
    ...payload,
    meta: {
      scorecardKey: payload.source,
      sourceDomain,
    },
  };

  console.log("[Planner Seed] Sending to planner:", {
    url: plannerSeedUrl,
    scorecardKey: payload.source,
    sourceDomain,
  });

  try {
    const plannerResponse = await fetch(plannerSeedUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-SCORECARD-INGEST-KEY": scorecardIngestKey,
      },
      body: JSON.stringify(seedPayload),
    });

    const data = await plannerResponse.json();

    if (!plannerResponse.ok) {
      console.error("[Planner Seed] Planner returned error:", data);
      response.status(plannerResponse.status).json({
        ok: false,
        error: data.error || "Planner request failed",
      });
      return;
    }

    console.log("[Planner Seed] Success:", data);
    response.json({
      ok: true,
      ...data,
    });
  } catch (error) {
    console.error("[Planner Seed] Network error:", error);
    response.status(502).json({
      ok: false,
      error: "Failed to connect to planner service",
    });
  }
});

app.use(express.static(distPath));

app.get("*", (request, response, next) => {
  if (request.path.startsWith("/api")) {
    next();
    return;
  }

  response.sendFile(indexPath);
});

app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});
