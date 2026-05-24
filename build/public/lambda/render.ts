import { renderMediaOnLambda } from "@remotion/lambda";
import type { APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda";

export const handler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  try {
    if (!event.body) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "Missing request body" }),
      };
    }

    const body = JSON.parse(event.body);
    const { title, backgroundColor } = body;

    if (!title) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: "Title is required" }),
      };
    }

    const functionName = process.env.REMOTION_FUNCTION_NAME;
    const serveUrl = process.env.REMOTION_SERVE_URL;

    if (!functionName || !serveUrl) {
      throw new Error("Missing required environment variables");
    }

    const outputLocation = await renderMediaOnLambda({
      region: "us-east-1",
      functionName,
      serveUrl,
      composition: "DynamicVideo",
      codec: "h264",
      inputProps: {
        title,
        backgroundColor,
      },
    });

    return {
      statusCode: 200,
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        videoUrl: outputLocation,
      }),
    };
  } catch (error) {
    console.error(error);

    return {
      statusCode: 500,
      body: JSON.stringify({
        error: "Video generation failed",
      }),
    };
  }
};
