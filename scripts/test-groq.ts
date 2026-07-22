import { Groq } from 'groq-sdk';

const groq = new Groq({ apiKey: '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' });

async function test() {
    try {
        const models = await groq.models.list();
        console.log("Models:", models.data.map(m => m.id).filter(id => id.includes('vision') || id.includes('llama')));
    } catch (e) {
        console.error(e);
    }
}
test();
