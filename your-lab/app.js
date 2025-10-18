const express = require("express");
const path = require("path");
const app = express();

app.use(express.static(path.join(__dirname, "public")));

app.get("/healthz", (req, res) => res.status(200).json({ status: "ok" }));

app.get("/api/echo", (req, res) => {
  const q = req.query.q ?? "hello";
  res.json({ echo: q, time: new Date().toISOString() });
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server running on ${PORT}`));
