import 'dotenv/config';
import fs from 'fs';
import path from 'path';

async function runTests() {
    console.log("=== Testing REST API for Gemini ===");
    
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
        console.error("No key");
        return;
    }

    const sampleImagePath = path.join(process.cwd(), 'public', 'ONDC_light.png');
    const fileBuffer = fs.readFileSync(sampleImagePath);
    
    // Test gemini-1.5-flash directly via REST
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-8b:generateContent?key=${key}`;
    
    const payload = {
        contents: [{
            parts: [
                {text: "What is this image?"},
                {inlineData: {
                    mimeType: "image/png",
                    data: fileBuffer.toString("base64")
                }}
            ]
        }]
    };

    try {
        const res = await fetch(url, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(payload)
        });
        
        const data = await res.json();
        console.log("Status:", res.status);
        console.log(JSON.stringify(data, null, 2));
    } catch (e) {
        console.error(e);
    }
}

runTests().catch(console.error);
