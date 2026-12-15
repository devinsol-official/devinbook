import type { Metadata } from "next";
import { McpContent } from "./McpContent";

export const metadata: Metadata = {
  title: "DevinBook MCP Server | Connect Claude & AI Assistants to Your Finances",
  description:
    "Connect Anthropic Claude Desktop, Cursor, and AI coding agents to DevinBook via Model Context Protocol (MCP). Query transactions, view spending breakdowns, and log expenses conversationally.",
  openGraph: {
    title: "DevinBook MCP Server | AI-Powered Financial Tracking",
    description:
      "Integrate DevinBook directly into Claude Desktop and AI agents using Model Context Protocol (MCP).",
    url: "https://devinbook.devinsol.com/mcp",
    siteName: "DevinBook",
  },
};

export default function McpPage() {
  return <McpContent />;
}
