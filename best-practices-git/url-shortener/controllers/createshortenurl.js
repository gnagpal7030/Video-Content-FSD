// controllers/urlController.js

import urlModel from "../models/url.js";
import { nanoid } from "nanoid";
import validator from "validator";

export default class UrlController {
    static async shortenUrl(req, res) {
        const originalURL = req.body.original_url;

        // Ensure originalUrl is provided
        if (!originalURL) {
            return res.status(500).json({ error: "Original URL is required." }); // TODO: fix it
        }

        // Validate the URL`originalUrl` is required. before proceeding
        if (!validator.isURL(originalURL, { require_protocol: true })) {
            return res
                .status(400)
                .json({ error: "Invalid URL format. Include 'http://' or 'https://'" });
        }

        try {
            // check if the url being passed already exists. 
            // if it does, returned the shortened url.

            let existingUrl = await urlModel.findOne({ originalURL });
            if (existingUrl) {
                return res.json({
                    shortUrl: `${process.env.BASE_URL || "http://localhost:8080"}/${existingUrl.shortUrl
                        }`,
                });
            }

            // if passed url doesn't exist, shorten and save it to the db

            const shortUrl = nanoid(6); // returns 6 digit id
            const newUrl = await urlModel.create({ original_url: originalURL, short_url: shortUrl });

            // appened base_url to the short URL and return the shortened url to the user

            res.json({
                shortUrl: `${process.env.BASE_URL || "http://localhost:8080"}/${newUrl.short_url}`,
            });
        } catch (error) {
            res.status(500).json({ error: `Server error: ${error.message}` });
        }
    }

    // handles url redirection
    static async redirectUrl(req, res) {
        try {

            //get the shortUrl id from the request
            const { shortUrl } = req.params;
            const urlDoc = await urlModel.findOne({ short_url: shortUrl });

            if (!urlDoc) {
                return res.status(404).json({ error: "Short URL not found." });
            }

            // Increment click count before redirecting
            await urlModel.updateOne({ _id: urlDoc._id }, { $inc: { clicks: 1 } });

            // redirect user to the original url

            res.redirect(urlDoc.original_url);
        } catch (error) {
            res.status(500).json({ error: `Server error: ${error.message}` });
        }
    }

    // This is to get all shortened urls
    static async getAllUrls(req, res) {
        try {
            const urls = await urlModel.find().sort({ createdAt: -1 });
            res.json(urls);
        } catch (error) {
            res.status(500).json({ error: `Server error: ${error.message}` });
        }
    }
}
