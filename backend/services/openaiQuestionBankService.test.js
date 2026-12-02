import {test, after} from "node:test";
import assert from "node:assert/strict";
import {generateQuestionDrafts} from "./openaiQuestionBankService.js";

const originalFetch = globalThis.fetch;
const originalKey = process.env.OPENAI_API_KEY;
after(() => {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = originalKey;
});

for (const bankType of ["individual_case", "topic_cases"]) {
    test(`${bankType} preserves case-study Markdown and complete input/output beyond the old word cap, without a keyword`, async () => {
        process.env.OPENAI_API_KEY = "test-placeholder";
        const prompt = "Skenario.\n\n### Ketentuan\n1. " + "ketentuan ".repeat(240)
            + "\n2. Gunakan array.\n\n### Contoh Input\n```text\nharga[0] = 100000\njumlah[0] = 1\n```"
            + "\n\n### Contoh Output\n```text\nTotal belanja = 500000\nBonus voucher\n```";
        let request;
        globalThis.fetch = async (url, options) => {
            request = JSON.parse(options.body);
            return {ok: true, json: async () => ({output_text: JSON.stringify({items: [{case_title: "Total Belanja", case_prompt: prompt}]})})};
        };
        const response = await generateQuestionDrafts({bankType, questionKind: "case_study", startNumber: 1, count: 1, materials: []});
        assert.equal(response.items[0].case_prompt, prompt);
        assert.match(request.input[0].content, /one requirement per line/);
        assert.match(request.input[0].content, /Do not supply a full solution/);
        assert.match(request.input[0].content, /Use only the provided course material or digest/);
    });
}
