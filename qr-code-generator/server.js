import express from "express";
import qrcode from "qrcode";

const app = express();

app.use(express.json());

app.post('/qr-code-generate', async (req, res) => {
    const url = req.body?.url ?? ""
    if (!url) {
        res.status(400).json({ "error": "url is mandatory in request body" });
        return;
    }

    try {
        const qrCodeImage = await qrcode.toDataURL(url);
        res.send(`<img src="${qrCodeImage}" alt="QR Code"/>`);
    } catch (err) {
        console.error('Error generating QR code:', err);
        res.status(500).send('Internal Server Error');
    }
});

app.listen(3000, () => {
    console.log("Server has started");
})
