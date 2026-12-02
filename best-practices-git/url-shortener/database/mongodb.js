import mongoose from "mongoose";

const mongoURL = "mongodb://localhost:27017/url-shortener"; // TODO: fix it

if (!mongoURL) {
    console.error("mongoDB URI not defined in .env file");
    process.exit(1);
}

mongoose.connection.on("error", err => {
    console.error("MongoDB Connection Error:", err);
});

// Graceful shutdown handling
process.on("SIGINT", async () => {
    await mongoose.connection.close();
    console.log("MongoDB Connection Closed. Exiting...");
    process.exit(0);
});



export default async () => {
    try {
        await mongoose.connect(mongoURL, {
            serverSelectionTimeoutMS: 5000, // Stop trying after 5 seconds if it can't connect
        });
        console.log("MongoDB Connected Successfully");
    } catch (err) {
        console.error("MongoDB Connection Error:", err);
        process.exit(1); // Exit the process if connection fails
    }
};
