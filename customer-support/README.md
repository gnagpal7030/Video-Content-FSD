# Customer support chat

A minimal Next.js customer-support chat powered by Groq's streaming chat completions API.

## Run locally

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and add your Groq API key.
3. Run `npm run dev` and open [http://localhost:3000](http://localhost:3000).

The API key is read only in the server-side chat route. Never add it to a `NEXT_PUBLIC_` variable.

## Deploy to Vercel

Import this folder as the project root and add `GROQ_API_KEY` in the Vercel project Environment Variables. Deploy with the default Next.js settings.
