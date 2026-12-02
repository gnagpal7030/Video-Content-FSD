import 'dotenv/config';
import express from "express";
import connectDB from "./database/mongodb.js"
import urlRoutes from "./routes/url.js";

connectDB();

const app = express();

app.use(express.json()); // To parse JSON requests

// Routes
app.use("", urlRoutes);

app.listen(process.env.PORT, (req, res) => {
    console.log("server has started");
});