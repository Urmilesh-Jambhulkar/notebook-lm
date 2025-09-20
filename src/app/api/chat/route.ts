import { Source } from "@/types";
import { openai } from "@ai-sdk/openai";
import { streamText } from "ai";

// interface Source {
//     content: string;
// }

export async function POST(req: Request) {
  const { messages, sources } = await req.json();

  const result = streamText({
      model: openai("gpt-4-turbo"),
      messages,
      system: `You are a helpful AI assistant. You have access to the following sources: ${sources
          ?.map((s: Source) => s.content)
          .join("\n\n")}. Use these sources to answer questions accurately.`,
  });

  return result.toTextStreamResponse();
}
