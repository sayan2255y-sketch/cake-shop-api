
const express = require("express");
const { GoogleGenAI } = require("@google/genai");

const router = express.Router();

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

router.post("/chat", async (req, res) => {
    try {
        const { message, history = [] } = req.body;

        if (!message || typeof message !== "string" || !message.trim()) {
            return res.status(400).json({
                success: false,
                message: "Please enter a message."
            });
        }

        const safeHistory = Array.isArray(history)
            ? history.slice(-10).filter(item =>
                ["user", "model"].includes(item.role) &&
                typeof item.text === "string"
            )
            : [];

        const contents = [
            ...safeHistory.map(item => ({
                role: item.role,
                parts: [{ text: item.text }]
            })),
            {
                role: "user",
                parts: [{ text: message.trim() }]
            }
        ];

        const response = await ai.models.generateContent({
            model: "gemini-3.5-flash-lite",
            contents,
            config: {
                systemInstruction:
                    "You are the friendly AI assistant of a Cake Shop website. Help customers with cakes, products, prices, orders, payments and delivery. Be polite and helpful. Reply in the language used by the customer. Never invent product prices, stock or order status. If you do not know something, ask the customer to contact the shop."
            }
        });

        res.json({
            success: true,
            reply: response.text
        });

    } catch (error) {
        console.error("Gemini Chat Error:", error.message);

        res.status(500).json({
            success: false,
            message: "AI chatbot is temporarily unavailable."
        });
    }
});

module.exports = router;
