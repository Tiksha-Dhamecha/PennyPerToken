Research Methodology & Limitations
I contacted three potential users who work with LLM APIs to understand their spending habits, cost-related challenges and expectations from a tool like PennyPerToken.

One participant provided genuine responses based on their personal experience. The other two participants used AI to generate their answers rather than sharing their experiences directly.

I have retained all three response sets for preliminary customer discovery, but I distinguish the genuine interview from the two AI-assisted responses. The latter are treated as potential customer insights rather than independently validated experiences or quotations.

Further direct interviews are needed to validate these findings.

1. D.S., independent developer
- Research status: Genuine interview — participant's personal experiences.
Spend: about $35–50 a month, OpenAI and Anthropic
Call: 10–15 minutes

D.S. builds small SaaS apps and AI bots for clients. He uses OpenAI for extraction jobs and Claude 3.5 Sonnet when the task is harder. He pays the API bill himself, so a surprise charge hurts. He checks each provider's dashboard by hand, and says it's hard to tell which client project caused a spike.

"I literally didn't notice a retry loop ate $18 overnight until my card declined next day."
"I don't need a fancy enterprise FinOps dashboard, I just want a text before I hit $10 in a day."
"Half the time I have no idea which client project is actually costing me money."

Most surprising: I thought he'd ask about cheaper models. He barely did. What worried him was a bug quietly burning money.

What it changed: His "which project costs me money" problem is basically the per-line breakdown, so I kept that front and center on the results page. Spend alerts came up too, but that's a different product, so it went on my later list.

2. A.S., student researcher
- Research status: AI-generated responses supplied by participant — not verified.
Spend: about $120 a month, reimbursed by her lab. Gemini, Groq and OpenAI
Call: 10–15 minutes

A.S. runs bulk evaluation scripts to benchmark RAG pipelines for research and her capstone. She uses Gemini 1.5 Pro, Llama 3.1 70B on Groq, and OpenAI embeddings. Every month she has to show her professor where the money went, so she copies numbers from each provider's export into Google Sheets. It takes her about an hour because every export looks different.

"Every provider formats their CSV export slightly differently, so I spend an hour every month just reconciling column names."
"Groq is cheap enough that I stopped checking it, which is probably bad when we scale the eval set."
"If you gave me one clean monthly PDF or CSV I could forward to my advisor, I'd use it tomorrow."

Most surprising: Saving money wasn't really her goal. She wanted the monthly paperwork to be less painful.

What it changed: It made me care about the report being easy to forward: a shareable link and calculations anyone can follow. CSV or PDF export went on the later list. My tool only estimates costs, so it can't reconcile real invoices.

3. S.S., final-year student
- Research status: AI-generated responses supplied by participant — not verified.
Spend: about $10–15 a month, OpenAI and Groq
Call: 10–15 minutes

S.S. is on a three-person team building a question-answering chatbot over college notes and syllabus PDFs for a mini-project. They started on free API tiers and hit rate limits just before their mid-semester review. Now they use prepaid OpenAI credits with GPT-4o-mini, and Groq as a fallback. All three share one API key, so nobody knows whose testing used up the credits.

"We put the same API key in a shared .env file and have no idea which teammate burned $8 testing loops last night."
"We only have a week before the panel viva, so I'm not setting up a complicated dashboard—I just need to know we won't hit zero mid-demo."
"Free tiers are fine until all three of us test at the same time and everything crashes."

Most surprising: They spend the least of anyone I talked to, and they were still the most stressed. A demo that might fail mattered more to them than saving a percentage.

What it changed: It's why I kept the "you're already efficient" result honest. A team like this has nothing to cut, so inventing savings for them would be wrong. Per-person usage tracking went on the later list.