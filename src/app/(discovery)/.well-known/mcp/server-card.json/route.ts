import { mcpServerCardResponse } from "@/lib/config/mcp-server-card";

export function GET(request: Request) {
  return mcpServerCardResponse(request);
}
