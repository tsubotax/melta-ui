# Copy Button

> クリップボードコピー + アイコン切替アニメーション付きボタン。
> Tailwind CSS 4

---

## 1. 原則

- **即時フィードバック**: コピー成功をアイコン切替で即座に伝える。トーストを出す必要がない軽量なフィードバック
- **バネ感**: `cubic-bezier(0.175, 0.885, 0.32, 1.275)` によるオーバーシュートで「ポンッ」とした物理的な手応えを演出する
- **自動復帰**: 2秒後にデフォルト状態に戻る。ユーザーの追加操作は不要
- **アイコンのみ**: ラベルなしのアイコンボタンとして使用。`aria-label` 必須

---

## 2. 解剖

```
┌─────────────────────────┐
│                         │
│     [Copy Icon]         │  ← デフォルト状態
│     [Check Icon]        │  ← コピー完了状態（absolute で重ねる）
│                         │
└─────────────────────────┘
```

| パーツ | 役割 | 必須 |
|--------|------|------|
| Container | ボタン外枠。hover/active の transform を受ける | Yes |
| Copy Icon | コピー操作を示すアイコン（デフォルト表示） | Yes |
| Check Icon | コピー完了を示すアイコン（完了時に pop 表示） | Yes |

---

## 3. パターン

### サイズ

| サイズ | Container | アイコン | 角丸 | パディング | 用途 |
|--------|-----------|---------|------|-----------|------|
| Large | 48×48px | w-6 h-6 | rounded-2xl | p-3 | 単体デモ、ヒーロー領域 |
| Medium | 40×40px | w-5 h-5 | rounded-xl | p-2.5 | コードブロックのヘッダー（デフォルト） |
| Small | 32×32px | w-4 h-4 | rounded-lg | p-2 | テーブルセル、コンパクトUI |

### スタイルバリエーション

| バリエーション | Container | ボーダー | 用途 |
|---------------|-----------|---------|------|
| Outlined | `bg-white` | `border border-slate-200` | カード内、明るい背景上 |
| Subtle | `bg-transparent` | なし | ツールバー、コードブロック上 |

---

## 4. 振る舞い

### 状態遷移

```
Default → Hover(scale 1.05) → Active(scale 0.9) → Copied(icon swap) → Default(2s後)
```

| 状態 | 視覚変化 | Duration / Easing |
|------|---------|-------------------|
| Default | Copy アイコン表示 | — |
| Hover | `scale(1.05)` | 250ms `cubic-bezier(0.175, 0.885, 0.32, 1.275)` |
| Active | `scale(0.9)` | 100ms `ease-out` |
| Copied | Copy→Check アイコン切替（pop） | 180ms `cubic-bezier(0.175, 0.885, 0.32, 1.275)` |
| 復帰 | Check→Copy アイコン切替 | 180ms（2秒後に自動実行） |

### アイコン切替の仕組み

- 2つの SVG を `absolute` で重ねる。基準になる Container は `relative`（位置を指定するときは `absolute`）と `inline-flex items-center justify-center`
- `opacity` + `scale` の同時遷移で pop エフェクトを実現
- `.copied` クラスの付け外しで状態を制御。Container の `group` と、アイコンの `group-[.copied]:` が受け持つ
- コピーに成功したときだけ `.copied` を付ける。失敗したとき（権限がない、`http` のページなど）は表示を変えない

### JavaScript

```javascript contract
// text をコピーし、成功したら 2 秒だけ完了の表示にする
function copyText(button, text) {
  // http のページなど、クリップボードが使えない環境では何もしない
  if (!navigator.clipboard) return;

  navigator.clipboard.writeText(text).then(function() {
    // 元の aria-label を覚える。完了の表示の間にもう一度押されたときは、覚え直さない
    if (!button._copyLabel) button._copyLabel = button.getAttribute('aria-label');
    button.classList.add('copied');
    button.setAttribute('aria-label', 'コピーしました');
    clearTimeout(button._copyTimer);
    button._copyTimer = setTimeout(function() {
      button.classList.remove('copied');
      button.setAttribute('aria-label', button._copyLabel);
      button._copyLabel = null;
    }, 2000);
  }, function() {
    // コピーできなかったときは、完了の表示にしない
  });
}

// コードブロック用: 同じブロックにある <code> の中身をコピーする
function copyCode(button) {
  copyText(button, button.parentElement.querySelector('code').textContent);
}
```

---

## 5. アクセシビリティ

### 必須事項
- `aria-label="コピー"` 必須（アイコンのみボタンのため）
- コピー完了時に `aria-label` を `"コピーしました"` に更新し、2秒後に戻す
- フォーカスリング: `focus-visible:ring-2 focus-visible:ring-primary-500/50`
- `prefers-reduced-motion: reduce` 時は `scale` アニメーションを無効化し、`opacity` 切替のみにする

### 禁止事項

- `aria-label` の省略
- コピー完了フィードバックなし（アイコン切替を省略しない）
- 復帰タイマーの省略（必ず自動で元に戻す）

---

## 6. Tailwind サンプル

> HTML は、§4 の JavaScript と組で使う。

### Medium（デフォルト — Outlined）

```html contract
<button
  type="button"
  class="group relative inline-flex items-center justify-center w-10 h-10 rounded-xl
         bg-white border border-slate-200 cursor-pointer hover:bg-gray-50
         transition-transform duration-[250ms] ease-[cubic-bezier(0.175,0.885,0.32,1.275)]
         hover:scale-105 active:scale-90 active:duration-100 active:ease-out
         focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50
         motion-reduce:transition-none motion-reduce:hover:scale-100 motion-reduce:active:scale-100"
  aria-label="コピー"
  onclick="copyText(this, '対象テキスト')"
>
  <svg class="absolute w-5 h-5 transition duration-[180ms] ease-[cubic-bezier(0.175,0.885,0.32,1.275)] motion-reduce:transition-none group-[.copied]:opacity-0 group-[.copied]:scale-50" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <rect x="3" y="3" width="13" height="13" rx="2.5" ry="2.5"></rect>
    <path d="M8 21h11a2 2 0 0 0 2-2v-11"></path>
  </svg>
  <svg class="absolute w-5 h-5 opacity-0 scale-50 transition duration-[180ms] ease-[cubic-bezier(0.175,0.885,0.32,1.275)] motion-reduce:transition-none group-[.copied]:opacity-100 group-[.copied]:scale-100" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="11" fill="currentColor" opacity="0.15"/>
    <polyline points="7 12.5 10.5 16 17 9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>
</button>
```

### Small（コードブロック用 — Subtle）

```html
<button
  type="button"
  class="group relative inline-flex items-center justify-center w-8 h-8 rounded-lg
         bg-transparent cursor-pointer hover:bg-gray-50
         transition-transform duration-[250ms] ease-[cubic-bezier(0.175,0.885,0.32,1.275)]
         hover:scale-105 active:scale-90 active:duration-100 active:ease-out
         focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50
         motion-reduce:transition-none motion-reduce:hover:scale-100 motion-reduce:active:scale-100"
  aria-label="コピー"
  onclick="copyText(this, '対象テキスト')"
>
  <svg class="absolute w-4 h-4 transition duration-[180ms] ease-[cubic-bezier(0.175,0.885,0.32,1.275)] motion-reduce:transition-none group-[.copied]:opacity-0 group-[.copied]:scale-50" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <rect x="3" y="3" width="13" height="13" rx="2.5" ry="2.5"></rect>
    <path d="M8 21h11a2 2 0 0 0 2-2v-11"></path>
  </svg>
  <svg class="absolute w-4 h-4 opacity-0 scale-50 transition duration-[180ms] ease-[cubic-bezier(0.175,0.885,0.32,1.275)] motion-reduce:transition-none group-[.copied]:opacity-100 group-[.copied]:scale-100" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="11" fill="currentColor" opacity="0.15"/>
    <polyline points="7 12.5 10.5 16 17 9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>
</button>
```

### コードブロックでの使用例

```html
<div class="relative bg-slate-900 rounded-xl p-4">
  <pre class="text-sm text-slate-100"><code>npm install melta-ui</code></pre>
  <button
    type="button"
    class="group absolute top-3 right-3 inline-flex items-center justify-center w-8 h-8 rounded-lg
           bg-transparent text-slate-400 cursor-pointer hover:text-slate-200
           transition-transform duration-[250ms] ease-[cubic-bezier(0.175,0.885,0.32,1.275)]
           hover:scale-105 active:scale-90 active:duration-100 active:ease-out
           focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50
           motion-reduce:transition-none motion-reduce:hover:scale-100 motion-reduce:active:scale-100"
    aria-label="コピー"
    onclick="copyCode(this)"
  >
    <svg class="absolute w-4 h-4 transition duration-[180ms] ease-[cubic-bezier(0.175,0.885,0.32,1.275)] motion-reduce:transition-none group-[.copied]:opacity-0 group-[.copied]:scale-50" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="3" width="13" height="13" rx="2.5" ry="2.5"></rect>
      <path d="M8 21h11a2 2 0 0 0 2-2v-11"></path>
    </svg>
    <svg class="absolute w-4 h-4 opacity-0 scale-50 transition duration-[180ms] ease-[cubic-bezier(0.175,0.885,0.32,1.275)] motion-reduce:transition-none group-[.copied]:opacity-100 group-[.copied]:scale-100" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="11" fill="currentColor" opacity="0.15"/>
      <polyline points="7 12.5 10.5 16 17 9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  </button>
</div>
```
