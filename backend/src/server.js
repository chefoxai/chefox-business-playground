import express from "express";
import pg from "pg";

const app = express();
const port = Number(process.env.PORT || 3001);
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

app.disable("x-powered-by");
app.use(express.json({ limit: "1mb" }));

app.get("/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", service: "chefox-api", database: "connected" });
  } catch (error) {
    console.error("Database health check failed:", error.message);
    res.status(503).json({ status: "error", service: "chefox-api", database: "disconnected" });
  }
});

app.listen(port, "0.0.0.0", () => {
  console.log(`Chefox local API listening on port ${port}`);
});

process.on("SIGTERM", async () => {
  await pool.end();
  process.exit(0);
});
