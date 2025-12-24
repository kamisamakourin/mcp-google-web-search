import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ErrorCode,
  McpError,
} from "@modelcontextprotocol/sdk/types.js";
import { chromium } from "playwright";
import * as cheerio from "cheerio";

const API_KEY = process.env.GOOGLE_API_KEY;
const CX = process.env.GOOGLE_CX;

if (!API_KEY || !CX) {
  throw new Error("GOOGLE_API_KEY and GOOGLE_CX environment variables are required");
}

const server = new Server(
  {
    name: "google-search-server",
    version: "2.0.0", // メジャーバージョンアップ
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "google_search",
        description: "Google検索を実行して、関連するWebページのリストを取得します。",
        inputSchema: {
          type: "object",
          properties: {
            query: { type: "string", description: "検索キーワード" },
          },
          required: ["query"],
        },
      },
      {
        name: "fetch_page",
        description: "URLからコンテンツを取得します。Webページ(JS対応)とPDFファイルの両方に対応しています。",
        inputSchema: {
          type: "object",
          properties: {
            url: { type: "string", description: "取得したいWebページまたはPDFのURL" },
          },
          required: ["url"],
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  // --- ツール1: Google検索 (変更なし) ---
  if (request.params.name === "google_search") {
    const { query } = request.params.arguments as { query: string };
    try {
      const searchUrl = `https://www.googleapis.com/customsearch/v1?key=${API_KEY}&cx=${CX}&q=${encodeURIComponent(query)}`;
      const response = await fetch(searchUrl);
      const data = await response.json();

      if (!data.items || data.items.length === 0) {
        return { content: [{ type: "text", text: "検索結果なし" }] };
      }

      const results = data.items.slice(0, 5).map((item: any) => 
        `Title: ${item.title}\nURL: ${item.link}\nSnippet: ${item.snippet}`
      ).join("\n\n");

      return {
        content: [
          {
            type: "text",
            text: `検索結果:\n\n${results}\n\n詳細が必要な場合は、上記のURLを指定して 'fetch_page' を実行してください。`,
          },
        ],
      };
    } catch (error) {
      return { content: [{ type: "text", text: `Search Error: ${String(error)}` }], isError: true };
    }
  }

  // --- ツール2: 高機能ページ取得 (Playwright + PDF) ---
  if (request.params.name === "fetch_page") {
    const { url } = request.params.arguments as { url: string };
    
    try {
      // 1. まずHEADリクエスト等でContent-Typeを確認する
      // (Playwrightを起動するのは重いため、PDFなら早期リターンする)
      const headResponse = await fetch(url, { method: 'HEAD' }).catch(() => null); 
      // HEADが禁止されているサーバーもあるため、失敗したらGETで試す等の分岐も可能ですが、
      // ここでは簡易的に拡張子判定も併用します。
      
      const isPdf = url.toLowerCase().endsWith(".pdf") || 
                    (headResponse && headResponse.headers.get("content-type")?.includes("application/pdf"));

      let extractedText = "";

      if (isPdf) {
        // === PDF処理ルート ===
        console.error(`[Info] Processing PDF: ${url}`);
        const pdfResponse = await fetch(url);
        const arrayBuffer = await pdfResponse.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const pdfParse = (await import("pdf-parse")) as any;
        const data = await pdfParse.default(buffer);
        extractedText = data.text;

      } else {
        // === Webページ処理ルート (Playwright) ===
        console.error(`[Info] Processing Web Page with Playwright: ${url}`);
        
        // ブラウザ起動
        const browser = await chromium.launch({ headless: true });
        const context = await browser.newContext({
          userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36"
        });
        const page = await context.newPage();

        try {
          // ページへ移動 (networkidle: 通信が落ち着くまで待機)
          await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
          
          // SPA対策: 少し待機（必要な場合）
          // await page.waitForTimeout(1000); 

          // JavaScript実行後のHTMLを取得
          const content = await page.content();
          
          // Cheerioでテキスト整形 (Playwright内でevaluateするより柔軟に制御可能)
          const $ = cheerio.load(content);
          $('script, style, nav, footer, header, noscript, svg, img').remove();
          extractedText = $('body').text();
          
        } finally {
          await browser.close();
        }
      }

      // 共通処理: テキストの整形とトリミング
      const cleanText = extractedText.replace(/\s+/g, ' ').trim();
      const maxLength = 12000;
      const finalText = cleanText.length > maxLength 
        ? cleanText.substring(0, maxLength) + "...(略)..." 
        : cleanText;

      return {
        content: [
          {
            type: "text",
            text: `URL: ${url} の取得結果:\n\n${finalText}`,
          },
        ],
      };

    } catch (error) {
      return { content: [{ type: "text", text: `Fetch Error: ${String(error)}` }], isError: true };
    }
  }

  throw new McpError(ErrorCode.MethodNotFound, "Unknown tool");
});

const transport = new StdioServerTransport();
await server.connect(transport);