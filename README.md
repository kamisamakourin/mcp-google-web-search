# MCP Google Web Search Server

> [!WARNING]
> **このリポジトリは開発を終了しました。** 検索に使うGoogle Custom Search JSON APIが2027年1月1日に提供終了するため、`google_search`は使えなくなります([公式の案内](https://developers.google.com/custom-search/v1/overview))。今後の更新や、ほかの検索APIへの対応は予定していません。

Google検索とWebページ/PDF取得機能を提供するMCP（Model Context Protocol）サーバーです。

## 概要

このMCPサーバーは、AIアシスタント（Claude等）からGoogle検索を実行し、WebページやPDFファイルのコンテンツを取得する機能を提供します。JavaScriptで動的に生成されるコンテンツにも対応しています。

### 主な機能

- **Google検索**: Google Custom Search APIを使用したWeb検索
- **Webページ取得**: Playwrightを使用した動的コンテンツ対応のページ取得
- **PDF取得**: PDFファイルからのテキスト抽出

## 必要な環境

- Node.js 18以上
- npm または yarn

## セットアップ

### 1. インストール

```bash
# リポジトリのクローン
git clone https://github.com/yourusername/mcp-google-web-search.git
cd mcp-google-web-search

# 依存関係のインストール
npm install

# Playwrightのブラウザをインストール
npx playwright install chromium
```

### 2. Google Custom Search APIの設定

#### APIキーの取得

1. [Google Cloud Console](https://console.cloud.google.com/)にアクセス
2. 新しいプロジェクトを作成（または既存のプロジェクトを選択）
3. 「APIとサービス」→「ライブラリ」から「Custom Search API」を検索して有効化
4. 「APIとサービス」→「認証情報」でAPIキーを作成

#### カスタム検索エンジンIDの取得

1. [Programmable Search Engine](https://programmablesearchengine.google.com/)にアクセス
2. 「新しい検索エンジン」をクリック
3. 検索対象を「ウェブ全体を検索」に設定
4. 作成後、「コントロールパネル」から検索エンジンID（cx）を確認

### 3. 環境変数の設定

以下の環境変数を設定してください：

```bash
# .envファイルを作成（推奨）
GOOGLE_API_KEY=your_api_key_here
GOOGLE_CX=your_search_engine_id_here
```

または、実行時に環境変数として指定：

```bash
GOOGLE_API_KEY=your_key GOOGLE_CX=your_cx npm start
```

## Claude Desktopでの使用方法

### 1. Claude Desktopの設定ファイルを開く

macOSの場合:
```bash
~/Library/Application Support/Claude/claude_desktop_config.json
```

Windowsの場合:
```bash
%APPDATA%\Claude\claude_desktop_config.json
```

### 2. MCPサーバーの設定を追加

```json
{
  "mcpServers": {
    "google-search": {
      "command": "node",
      "args": [
        "/path/to/mcp-google-web-search/dist/index.js"
      ],
      "env": {
        "GOOGLE_API_KEY": "your_api_key_here",
        "GOOGLE_CX": "your_search_engine_id_here"
      }
    }
  }
}
```

**注意**: TypeScriptファイルを直接実行する場合は、`tsx`を使用：

```json
{
  "mcpServers": {
    "google-search": {
      "command": "npx",
      "args": [
        "tsx",
        "/path/to/mcp-google-web-search/src/index.ts"
      ],
      "env": {
        "GOOGLE_API_KEY": "your_api_key_here",
        "GOOGLE_CX": "your_search_engine_id_here"
      }
    }
  }
}
```

### 3. Claude Desktopを再起動

設定を反映させるため、Claude Desktopアプリケーションを完全に終了してから再起動してください。

## 使用可能なツール

### google_search

Google検索を実行します。

**パラメータ:**
- `query` (string, 必須): 検索キーワード

**使用例:**
```
「最新のTypeScriptの機能について検索して」
「React 19の新機能を調べて」
```

### fetch_page

URLからコンテンツを取得します。WebページとPDFファイルの両方に対応。

**パラメータ:**
- `url` (string, 必須): 取得したいWebページまたはPDFのURL

**使用例:**
```
「https://example.com のページ内容を取得して」
「このPDFファイルの内容を読んで: https://example.com/document.pdf」
```

## 開発

### ビルド

TypeScriptをコンパイル：
```bash
npx tsc
```

### 開発モード

ファイル変更を監視して自動コンパイル：
```bash
npx tsc --watch
```

### 型チェック

```bash
npx tsc --noEmit
```

### 直接実行（開発時）

```bash
GOOGLE_API_KEY=your_key GOOGLE_CX=your_cx npx tsx src/index.ts
```

## トラブルシューティング

### エラー: "GOOGLE_API_KEY and GOOGLE_CX environment variables are required"

環境変数が正しく設定されていません。`.env`ファイルを作成するか、環境変数を設定してください。

### エラー: "Executable doesn't exist" (Playwright)

Playwrightのブラウザがインストールされていません：
```bash
npx playwright install chromium
```

### PDFの取得に失敗する

PDFファイルが大きすぎる場合や、保護されている場合は取得できないことがあります。

### 検索結果が表示されない

- Google Custom Search APIの無料枠（1日100クエリ）を超えていないか確認
- APIキーとカスタム検索エンジンIDが正しいか確認
- Custom Search APIが有効化されているか確認

## 制限事項

- Google Custom Search API: 無料枠は1日100クエリまで
- 取得したテキストは12,000文字で切り詰められます
- 一部の動的コンテンツやSPAは完全に取得できない場合があります

## ライセンス

ISC

## 貢献

Issue報告やPull Requestは歓迎します。

## 更新履歴

- v2.0.0: Playwright導入による動的コンテンツ対応
- v1.0.0: 初期リリース