import 'dotenv/config';
import { analyzeProductWithRealAI, processDocumentWithRealAI } from '../server/services/realAIService.js';
import fs from 'fs';
import path from 'path';

async function runTests() {
    console.log("=== AI Services Test ===");
    console.log(`GROQ_API_KEY Configured: ${!!process.env.GROQ_API_KEY}`);
    
    // Load a sample image
    const sampleImagePath = path.join(process.cwd(), 'public', 'ONDC_light.png');
    
    let fileBuffer: Buffer;
    try {
        fileBuffer = fs.readFileSync(sampleImagePath);
        console.log(`Loaded sample image from: ${sampleImagePath} (${Math.round(fileBuffer.length / 1024)} KB)`);
    } catch (e) {
        console.error("Failed to load sample image. Ensure public/ONDC_light.png exists.");
        return;
    }

    console.log("\n--- Testing Product Analysis ---");
    const productResult = await analyzeProductWithRealAI(fileBuffer, "Test Image of ONDC Logo");
    console.log(JSON.stringify(productResult, null, 2));

    console.log("\n--- Testing Document OCR Extraction ---");
    const docResult = await processDocumentWithRealAI(fileBuffer, "image/png", "GST Certificate");
    console.log(JSON.stringify(docResult, null, 2));
    
    if (!process.env.GROQ_API_KEY) {
        console.log("\n⚠️ NOTE: Since GROQ_API_KEY is not set in your .env, the API returned the safe mock data. To see the REAL AI in action, add your key to the .env file and re-run this script.");
    }
}

runTests().catch(console.error);
