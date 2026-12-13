# Study Planner

> **Note**: 本リポジトリは、生成AIを活用して構成・設計・開発のサンプルとして検討・作成したものです。実際の運用や要件に合わせて調整・拡張することを前提としています。

学習スケジュールや進捗、手書きノートなどを一元管理できるWebアプリケーションの検討・開発サンプルです。  
バックエンドに [Supabase](https://supabase.com/) を採用し、データの永続化やユーザー認証、手書きノート管理などの構成を検証しています。

## AI活用による検討・開発ポイント

* **構成・設計の壁打ち**: 学習管理に必要なデータ構造や画面構成、設計書（[設計書.md](./設計書.md)）のたたき台作成にAIを活用
* **画面・ロジック開発の加速**: HTML/CSS/JavaScript によるUIやタスク管理・ダウンロード処理などのコード生成・調整に活用
* **データベース・認証まわりの実装支援**: Supabase 向けSQL（`supabase-schema.sql`, `supabase-handwritten-notes.sql`）やメール認証設定ガイド（`supabase-email-setup.md`）の素案作成・整理に活用

## 主な機能（検討サンプル）

* **学習計画・タスク管理** (`index.html`, `script.js`)
  * 日々の学習予定や進捗の登録・管理イメージ
* **手書きノート機能** (`supabase-handwritten-notes.sql`)
  * 学習メモや手書きノートデータの保存・管理スキーマ案
* **デモ・データダウンロード** (`download.html`, `download-demo.js`)
  * サンプルデータの確認やダウンロード動作の検証用画面・スクリプト

## 技術スタック

* **フロントエンド**: HTML5, CSS3, Vanilla JavaScript
* **バックエンド / BaaS**: [Supabase](https://supabase.com/) (PostgreSQL, Auth)

## ディレクトリ構成

```text
study-planner/
├── index.html                      # メイン画面
├── styles.css                      # メイン画面用スタイル
├── script.js                       # メインロジック
├── download.html                   # ダウンロード画面
├── download.css                    # ダウンロード画面用スタイル
├── download-demo.js                # ダウンロード・デモ処理
├── supabase-config.js              # Supabase 接続設定
├── supabase-schema.sql             # データベース定義（基本テーブル）
├── supabase-handwritten-notes.sql  # データベース定義（手書きノート用）
├── supabase-email-setup.md         # Supabase メール認証設定ガイド
└── 設計書.md                       # システム設計書
