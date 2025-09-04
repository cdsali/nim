// index.js

const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const xlsx = require("xlsx");
const { PDFDocument } = require("pdf-lib");
const mysql = require("mysql2");

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

// ---------- MySQL Setup ----------
const db = mysql.createConnection({
  host: "localhost",       // 👈 your MySQL host
  user: "root",            // 👈 your MySQL username
  password: "Mamapapa02%",            // 👈 your MySQL password
  database: "nim" // 👈 replace with your database name
});

db.connect((err) => {
  if (err) {
    console.error("❌ MySQL connection failed:", err);
    process.exit(1);
  } else {
    console.log("✅ Connected to MySQL");
  }
});

// ---------- Excel Path ----------
const excelPath = "C:/Users/Desktop-150/Desktop/1900/nin.xlsx";

// ---------- Read Excel ----------
function loadExcelData() {
  const workbook = xlsx.readFile(excelPath);
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = xlsx.utils.sheet_to_json(sheet, { header: 1, defval: "" });

  const data = rows.slice(1).map((row) => ({
    wilaya: row[0] || "",
    code: String(row[1] || "").trim(),
    nim: String(row[2] || "").trim(),
    url: row[6] || "",
    nom: row[7] || "",
    prenom: row[8] || ""
  }));

  return data.filter((r) => r.url.trim() !== "");
}

// ---------- Merge PDFs ----------
async function mergePDFs(folderPath, files) {
  const mergedPdf = await PDFDocument.create();

  for (const file of files) {
    const filePath = path.join(folderPath, file);
    const pdfBytes = fs.readFileSync(filePath);
    const pdf = await PDFDocument.load(pdfBytes);
    const pages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
    pages.forEach((page) => mergedPdf.addPage(page));
  }

  return await mergedPdf.save();
}

// ---------- API Routes ----------

// GET /api/rows — Read Excel and exclude rows already in MySQL
app.get("/api/rows", (req, res) => {
  try {
    const excelRows = loadExcelData();

    db.query("SELECT code FROM sous", (err, results) => {
      if (err) {
        console.error("❌ MySQL SELECT error:", err);
        return res.status(500).json({ error: "Database error" });
      }

      const existingCodes = new Set(results.map((row) => String(row.code).trim()));

      const filteredRows = excelRows.filter(
        (row) => !existingCodes.has(String(row.code).trim())
      );

      res.json(filteredRows);
    });
  } catch (err) {
    console.error("❌ Excel read error:", err);
    res.status(500).json({ error: "Failed to load data" });
  }
});

// POST /api/update — Save to MySQL (code, nom, prenom, nin)
app.post("/api/update", (req, res) => {
  const { url, nom, prenom, nin, code } = req.body;
 console.log("Incoming body:", req.body);
  if (!url || !nom || !prenom || !nin || !code) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  const sql = `
    INSERT INTO sous (code, nom, prenom, nin)
    VALUES (?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE nom = VALUES(nom), prenom = VALUES(prenom), nin = VALUES(nin)
  `;

  db.query(sql, [code, nom, prenom, nin], (err, result) => {
    if (err) {
      console.error("❌ MySQL INSERT error:", err);
      return res.status(500).json({ error: "Failed to save data" });
    }

    console.log("✅ Saved to sous:", { code, nom, prenom, nin });
    res.json({ success: true, id: result.insertId });
  });
});

// GET /api/merge-pdf?url=FOLDER_PATH — Merge PDFs
app.get("/api/merge-pdf", async (req, res) => {
  const folderUrl = req.query.url;
  if (!folderUrl) return res.status(400).send("Missing folder URL");

  try {
    const folderPath = path.normalize(folderUrl);

    if (!fs.existsSync(folderPath)) {
      return res.status(404).send("Folder not found");
    }

    const pdfFiles = fs
      .readdirSync(folderPath)
      .filter((f) => f.toLowerCase().endsWith(".pdf"));

    if (pdfFiles.length === 0) {
      return res.status(404).send("No PDF files in folder");
    }

    const mergedPdfBytes = await mergePDFs(folderPath, pdfFiles);

    res.writeHead(200, {
      "Content-Type": "application/pdf",
      "Content-Disposition": "inline; filename=merged.pdf",
      "Content-Length": mergedPdfBytes.length,
    });

    res.end(Buffer.from(mergedPdfBytes));
  } catch (err) {
    console.error("❌ Error merging PDFs:", err);
    res.status(500).send("Failed to merge PDFs");
  }
});

// ---------- Start Server ----------
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
