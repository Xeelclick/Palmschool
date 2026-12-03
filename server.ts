import express from "express";
import path from "path";
import http from "http";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { attachMirrorServer } from "./mirror-server";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route for sending emails via Resend API
  app.post("/api/send-email", async (req, res) => {
    try {
      const { to, subject, html, text } = req.body;
      const resendApiKey = process.env.RESEND_API_KEY;

      if (!resendApiKey) {
        // If Resend API key is not configured, we return success (simulated email dispatch)
        // while the frontend also displays the secure 6-digit OTP code on screen.
        return res.json({ 
          success: true, 
          simulated: true, 
          message: "Resend API key not configured. OTP dispatched via secure on-screen simulation." 
        });
      }

      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${resendApiKey}`
        },
        body: JSON.stringify({
          from: "School Manager <noreply@palmschool.online>",
          to: [to],
          subject: subject || "School Flow Verification Code",
          html: html || `<p>${text}</p>`
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to send email via Resend API");
      }

      return res.json({ success: true, data });
    } catch (error: any) {
      console.error("Email send error:", error);
      return res.status(500).json({ success: false, message: error.message || "Failed to send email" });
    }
  });

  // Health check endpoint
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Vite middleware for development or static serving for production
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  attachMirrorServer(httpServer);

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
