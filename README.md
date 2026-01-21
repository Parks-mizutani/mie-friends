# みんなの掲示板 - リアルタイム掲示板アプリ

三重県青年中央会 講習会（2026年2月9日）で使用するリアルタイム掲示板アプリです。

## 機能

### 参加者向け
- QRコードを読み取ってブラウザから参加（アプリ不要）
- ニックネーム入力（任意、未入力なら「匿名」）
- テキスト投稿（140文字まで）
- 投稿一覧のリアルタイム表示

### 管理者（講演者）向け
- プロジェクター投影用の表示モード
- 投稿のピン留め（注目表示）
- 不適切な投稿の削除
- 掲示板のリセット（全投稿削除）

## 起動方法

### 1. 依存関係のインストール

```bash
npm install
```

### 2. サーバーの起動

```bash
npm start
```

### 3. アクセス

サーバー起動後、以下のURLにアクセスできます：

| 画面 | URL |
|------|-----|
| 参加者画面 | http://localhost:3000 |
| 表示用画面（プロジェクター） | http://localhost:3000/display.html |
| 管理画面 | http://localhost:3000/admin.html?password=mie2026 |

## 環境変数

| 変数名 | 説明 | デフォルト値 |
|--------|------|-------------|
| PORT | サーバーのポート番号 | 3000 |
| ADMIN_PASSWORD | 管理画面のパスワード | mie2026 |

例：
```bash
PORT=8080 ADMIN_PASSWORD=mypassword npm start
```

## デプロイ方法

### Render

1. GitHubにリポジトリをプッシュ
2. [Render](https://render.com) でアカウント作成
3. 「New Web Service」を選択
4. リポジトリを接続
5. 以下の設定を入力：
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
6. 環境変数を設定（`ADMIN_PASSWORD`）
7. 「Create Web Service」をクリック

### Railway

1. [Railway](https://railway.app) でアカウント作成
2. 「New Project」→「Deploy from GitHub repo」
3. リポジトリを選択
4. 環境変数を設定
5. 自動でデプロイされます

### Fly.io

1. [Fly.io CLI](https://fly.io/docs/hands-on/install-flyctl/) をインストール
2. 以下のコマンドを実行：

```bash
fly launch
fly secrets set ADMIN_PASSWORD=your-password
fly deploy
```

## 技術スタック

- **バックエンド**: Node.js + Express + Socket.io
- **フロントエンド**: HTML + CSS + JavaScript（フレームワークなし）
- **データ保存**: インメモリ（講演中のみ使用のため永続化不要）
- **QRコード生成**: qrcode ライブラリ

## 講演当日の使い方

1. サーバーを起動（または事前にデプロイ）
2. プロジェクターに `display.html` を表示
3. 参加者に画面上のQRコードを読み取ってもらう
4. 管理画面で投稿の管理（ピン留め・削除）
5. 講演終了後、全投稿削除でリセット

## 注意事項

- 本番環境では必ず `ADMIN_PASSWORD` を変更してください
- 同時接続30人程度を想定しています
- データはサーバー再起動で消去されます（インメモリ保存）

---

**Powered by Claude Code**

このアプリは Claude Code で作成されました。
