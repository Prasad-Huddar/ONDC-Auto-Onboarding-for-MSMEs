import 'dotenv/config';
import fs from 'fs';
import path from 'path';

async function testOpenAI() {
    const key = process.env.OPENAI_API_KEY;
    if (!key) {
        console.error("No OPENAI_API_KEY found");
        return;
    }

    const sampleImagePath = path.join(process.cwd(), 'public', 'ONDC_light.png');
    const fileBuffer = fs.readFileSync(sampleImagePath);
    const base64Image = fileBuffer.toString('base64');
    
    console.log("Testing OpenAI Vision...");
    try {
        const res = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${key}`
            },
            body: JSON.stringify({
                model: 'gpt-4o-mini',
                messages: [
                    {
                        role: 'user',
                        content: [
                            { type: 'text', text: 'What is this image?' },
                            { type: 'image_url', image_url: { url: `data:image/png;base64,${base64Image}` } }
                        ]
                    }
                ],
                max_tokens: 50
            })
        });
        
        const data = await res.json();
        console.log("Status:", res.status);
        if (data.error) {
            console.log("Error:", data.error.message);
        } else {
            console.log("Success! Output:", data.choices[0].message.content);
        }
    } catch (e) {
        console.error(e);
    }
}

testOpenAI().catch(console.error);
