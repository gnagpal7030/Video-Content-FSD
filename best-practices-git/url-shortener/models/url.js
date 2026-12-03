import mongoose from "mongoose";

const urlSchema = new mongoose.Schema(
    {
        original_url: {
            type: String,
            required: true,
        },
        short_url: {
            type: String,
            unique: true,
            index: true,
        },
        clicks: { type: Number, default: 0 },
        created_at: { type: Date, default: Date.now, expires: "30d" }, // Auto-delete after 30 days
    },
    { versionKey: false } // prevents mongoose from adding version key  `__v` to document ;
);

export default mongoose.model("URL", urlSchema);
