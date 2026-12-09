# v1.1.2 公開前ブラウザーQA

2026-12-09。v1.1.2 の既存PRに、再現可能な実ブラウザー検証を追加。
ローカルでは node --test tests/cta.test.mjs tests/ruby.test.mjs、npm install --no-save --no-package-lock --ignore-scripts playwright@1.55.0、npx playwright install chromium、node tests/browser-release.mjs の順。
GitHub ActionsのPRトリガーでも同じ処理。デプロイなし、読み取り権限のみ、合成データのみ、外部サイトへの遷移なし。
qa-browser/report.json とスクリーンショット、合成JSONと認定PNGを確認。公開・実際の児童データには触れない。

検証幅: 320/375/390/768/1024/1440px、844×390横向き。
画面: ホーム、入力（連続・時間）、計測設定、段位、成長、お手本、テーマB/C、認定賞。
操作: 保存、ルビOFF/ON・再読込、記録の保持、JSON出力、Service Worker制御下のオフライン、連続回数計測、端数入力、認定PNG出力、ページエラー。
ページ横はみ出し・空ルビ・操作失敗は失敗扱い。個別ボタン内のはみ出し/タップ領域は警告として記録し、スクリーンショットを目視する。自動テストの成功だけでアクセシビリティ合格としない。

未判定: 実行結果を別途確認。iPhone Safari/PWA実機・Android実機・読み上げ・200%拡大・色覚配慮・コントラスト・児童の初見操作・安全案内・外部リンク・本番更新経路は別検証。note販売素材は公開リポジトリに置かない。

## 初回実行で検出した問題
Ubuntu 26.04とPlaywright 1.55の非互換を回避し、Ubuntu 24.04で実行。既存15件合格。Chromium実行は320px計測画面に29px横はみ出し、月送りボタン幅約32.6pxを検出。他6幅・テーマB/C・保存/オフライン・計測/PNG・page errorチェック合格。rubyがflex/gridラベルを分割しないよう入力ラベルとチェックボックス説明をspanで囲い、320pxの時間選択を3列化、月送り48px以上へ。再実行で判定する。
