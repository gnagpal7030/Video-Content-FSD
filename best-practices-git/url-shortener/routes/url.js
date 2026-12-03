import express from "express";
import urlController from "../controllers/createshortenurl.js";

const router = express.Router();

// Define routes
router.get("/urls", urlController.getAllUrls);
router.post("/shorten", urlController.shortenUrl);
router.get("/:shortUrl", urlController.redirectUrl);

export default router;
