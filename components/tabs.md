# Tabs

> コンテンツ切り替えタブコンポーネント仕様。
> Tailwind CSS 4

---

## 1. 原則

- **コンテンツ切り替え**: 同一ページ内で関連するコンテンツ群を切り替え表示する
- **インジケーター**: アクティブタブの位置を視覚的に示す（バリアントにより形状が異なる）
- **キーボード操作**: 矢印キーでタブ間移動。disabled タブはスキップ
- **1つだけアクティブ**: 常に1つのタブのみが選択状態

---

## 2. 解剖

### underline バリアント

```
  [一般]   [通知]   [セキュリティ]
  ━━━━━
  一般設定の内容がここに表示されます。
```

### bar バリアント

```
  [    一般    |    通知    |  セキュリティ  ]
               ━━━━
  通知設定の内容がここに表示されます。
```

| パーツ | 役割 | 必須 |
|--------|------|------|
| Tab List | タブのコンテナ。`role="tablist"` を持つ | Yes |
| Tab | 個々のタブボタン。`role="tab"` を持つ | Yes |
| Tab Panel | タブに対応するコンテンツ領域。`role="tabpanel"` を持つ | Yes |
| Indicator | アクティブタブのインジケーター（underline: 下線 / bar: 丸角バー） | Yes |

---

## 3. パターン

### 3-1. バリアント

| バリアント | 説明 | 用途 |
|-----------|------|------|
| **underline** | 左寄せ、全幅下線インジケーター | 設定画面・詳細ページ |
| **bar** | 均等幅、テキスト幅の丸角バーインジケーター | プロフィール・一覧ページ |

### 3-2. underline 状態

| 状態 | スタイル |
|------|---------|
| Active | `text-primary-500 font-semibold border-b-2 border-primary-500 cursor-default` |
| Inactive | `text-slate-500 font-medium border-b-2 border-transparent hover:text-slate-700 cursor-pointer` |
| Disabled | `text-slate-300 border-b-2 border-transparent cursor-not-allowed` |

### 3-3. bar 状態

| 状態 | スタイル |
|------|---------|
| Active | `flex-1 relative flex items-center justify-center py-4 text-sm font-semibold text-slate-900 hover:bg-slate-100 cursor-pointer` + インジケーターバー |
| Inactive | `flex-1 relative flex items-center justify-center py-4 text-sm font-medium text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer` |
| Disabled | `flex-1 relative flex items-center justify-center py-4 text-sm font-medium text-slate-300 cursor-not-allowed` |

**bar インジケーター**（Active 時のみ、子要素 `<span data-tab-bar>` で配置）:

```
absolute bottom-0 left-1/2 -translate-x-1/2 w-14 h-1 rounded-[2px] bg-primary-500
```

### 3-4. フォーカス

- **マウスクリック**: フォーカスリング非表示（`outline-none`）
- **キーボード操作**: `focus-visible:ring-2 focus-visible:ring-primary-500/50`

---

## 4. 振る舞い

### underline Tab

```
px-4 py-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 transition-colors
```

| プロパティ | Active | Inactive | Disabled |
|-----------|--------|----------|----------|
| テキスト色 | `text-primary-500` | `text-slate-500` | `text-slate-300` |
| フォントウェイト | `font-semibold` | `font-medium` | `font-medium` |
| ボーダー | `border-b-2 border-primary-500` | `border-b-2 border-transparent` | `border-b-2 border-transparent` |
| ホバー | — | `hover:text-slate-700` | — |
| カーソル | `default` | `pointer` | `cursor-not-allowed` |

### bar Tab

```
flex-1 relative flex items-center justify-center py-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 transition-colors
```

| プロパティ | Active | Inactive | Disabled |
|-----------|--------|----------|----------|
| テキスト色 | `text-slate-900` | `text-slate-400` | `text-slate-300` |
| フォントウェイト | `font-semibold` | `font-medium` | `font-medium` |
| ホバー背景 | `hover:bg-slate-100` | `hover:bg-slate-100` | — |
| ホバーテキスト | — | `hover:text-slate-600` | — |
| カーソル | `pointer` | `pointer` | `cursor-not-allowed` |
| インジケーター | 丸角バー（子要素） | — | — |

### Tab List

```
flex border-b border-slate-200
```

### Tab Panel

```
py-4
```

---

## 5. アクセシビリティ

| 属性 | 値 |
|------|------|
| `role="tablist"` | タブリストのコンテナ |
| `role="tab"` | 各タブボタン |
| `role="tabpanel"` | 各コンテンツパネル |
| `aria-selected` | `"true"` / `"false"` |
| `aria-controls` | 対応するパネルの id |
| `aria-labelledby` | パネルに対応するタブの id |
| `tabindex` | Active: `"0"` / Inactive: `"-1"` |

### キーボード操作

| キー | 動作 |
|------|------|
| `←` / `→` | 前/次のタブに移動（disabled をスキップ） |
| `Home` | 最初のタブに移動 |
| `End` | 最後のタブに移動 |

### キーボードナビゲーション JavaScript

```javascript contract=underline,bar
// 矢印キー・Home・End で、ほかのタブへ移る。選べないタブは飛ばす。role="tablist" の要素の onkeydown に付ける
function handleTabKeydown(event) {
  var tabs = Array.from(event.currentTarget.querySelectorAll('[role="tab"]:not([disabled]):not([aria-disabled="true"])'));
  var index = tabs.indexOf(event.target);
  var next = -1;
  switch (event.key) {
    case 'ArrowRight': next = (index + 1) % tabs.length; break;
    case 'ArrowLeft': next = (index - 1 + tabs.length) % tabs.length; break;
    case 'Home': next = 0; break;
    case 'End': next = tabs.length - 1; break;
    default: return;
  }
  event.preventDefault();
  // 移った先のタブを押したことにして、パネルも切り替える（onclick の switchTab か switchBarTab が動く）
  tabs[next].click();
  tabs[next].focus();
}
```

タブリスト（`role="tablist"` の要素）に、`onkeydown="handleTabKeydown(event)"` を付ける。underline と bar のどちらでも使える。§6 の見本には付けてある。

> 共通: prohibited.md「カラー」「アクセシビリティ」参照

---

## 6. Tailwind サンプル

### underline: 基本タブ

```html contract=underline
<div>
  <div role="tablist" aria-label="設定タブ" class="flex border-b border-slate-200" id="tablist-1" onkeydown="handleTabKeydown(event)">
    <button type="button" role="tab" aria-selected="true" aria-controls="tab-panel-1" id="tab-1" tabindex="0"
      class="px-4 py-2.5 text-sm font-semibold text-primary-500 border-b-2 border-primary-500 cursor-default outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 transition-colors"
      onclick="switchTab('tablist-1', 'tab-1')">
      一般
    </button>
    <button type="button" role="tab" aria-selected="false" aria-controls="tab-panel-2" id="tab-2" tabindex="-1"
      class="px-4 py-2.5 text-sm font-medium text-slate-500 border-b-2 border-transparent hover:text-slate-700 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 transition-colors"
      onclick="switchTab('tablist-1', 'tab-2')">
      通知
    </button>
  </div>
  <div id="tab-panel-1" role="tabpanel" aria-labelledby="tab-1" tabindex="0" class="py-4">
    <p class="text-sm text-body">一般設定の内容</p>
  </div>
  <div id="tab-panel-2" role="tabpanel" aria-labelledby="tab-2" tabindex="0" class="py-4 hidden">
    <p class="text-sm text-body">通知設定の内容</p>
  </div>
</div>
```

### underline: Disabled タブ

```html
<button type="button" role="tab" aria-selected="false" tabindex="-1" disabled aria-disabled="true"
  class="px-4 py-2.5 text-sm font-medium text-slate-300 border-b-2 border-transparent cursor-not-allowed">
  エンタープライズ
</button>
```

### underline: JavaScript

```javascript contract=underline
function switchTab(tablistId, activeTabId) {
  var tablist = document.getElementById(tablistId);
  var tabs = tablist.querySelectorAll('[role="tab"]');
  tabs.forEach(function(tab) {
    var panelId = tab.getAttribute('aria-controls');
    var panel = document.getElementById(panelId);
    if (tab.id === activeTabId) {
      tab.setAttribute('aria-selected', 'true');
      tab.setAttribute('tabindex', '0');
      tab.classList.remove('text-slate-500', 'border-transparent', 'font-medium', 'hover:text-slate-700', 'cursor-pointer');
      tab.classList.add('text-primary-500', 'border-primary-500', 'font-semibold', 'cursor-default');
      if (panel) panel.classList.remove('hidden');
    } else {
      tab.setAttribute('aria-selected', 'false');
      tab.setAttribute('tabindex', '-1');
      tab.classList.remove('text-primary-500', 'border-primary-500', 'font-semibold', 'cursor-default');
      if (!tab.disabled) {
        tab.classList.add('text-slate-500', 'border-transparent', 'font-medium', 'hover:text-slate-700', 'cursor-pointer');
      }
      if (panel) panel.classList.add('hidden');
    }
  });
}
```

### bar: 基本タブ

```html contract=bar
<div>
  <div role="tablist" aria-label="プロフィールタブ" class="flex border-b border-slate-200" id="bar-tablist-1" onkeydown="handleTabKeydown(event)">
    <button type="button" role="tab" aria-selected="true" aria-controls="bar-panel-1" id="bar-tab-1" tabindex="0"
      class="flex-1 relative flex items-center justify-center py-4 text-sm font-semibold text-slate-900 hover:bg-slate-100 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 transition-colors"
      onclick="switchBarTab('bar-tablist-1', 'bar-tab-1')">
      投稿
      <span data-tab-bar class="absolute bottom-0 left-1/2 -translate-x-1/2 w-14 h-1 rounded-[2px] bg-primary-500"></span>
    </button>
    <button type="button" role="tab" aria-selected="false" aria-controls="bar-panel-2" id="bar-tab-2" tabindex="-1"
      class="flex-1 relative flex items-center justify-center py-4 text-sm font-medium text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 transition-colors"
      onclick="switchBarTab('bar-tablist-1', 'bar-tab-2')">
      いいね
    </button>
    <button type="button" role="tab" aria-selected="false" aria-controls="bar-panel-3" id="bar-tab-3" tabindex="-1"
      class="flex-1 relative flex items-center justify-center py-4 text-sm font-medium text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 transition-colors"
      onclick="switchBarTab('bar-tablist-1', 'bar-tab-3')">
      メディア
    </button>
  </div>
  <div id="bar-panel-1" role="tabpanel" aria-labelledby="bar-tab-1" tabindex="0" class="py-4">
    <p class="text-sm text-body">投稿の内容</p>
  </div>
  <div id="bar-panel-2" role="tabpanel" aria-labelledby="bar-tab-2" tabindex="0" class="py-4 hidden">
    <p class="text-sm text-body">いいねの内容</p>
  </div>
  <div id="bar-panel-3" role="tabpanel" aria-labelledby="bar-tab-3" tabindex="0" class="py-4 hidden">
    <p class="text-sm text-body">メディアの内容</p>
  </div>
</div>
```

### bar: JavaScript

```javascript contract=bar
function switchBarTab(tablistId, activeTabId) {
  var tablist = document.getElementById(tablistId);
  var tabs = tablist.querySelectorAll('[role="tab"]');
  var bar = tablist.querySelector('[data-tab-bar]');
  tabs.forEach(function(tab) {
    var panelId = tab.getAttribute('aria-controls');
    var panel = document.getElementById(panelId);
    if (tab.id === activeTabId) {
      tab.setAttribute('aria-selected', 'true');
      tab.setAttribute('tabindex', '0');
      tab.classList.remove('text-slate-400', 'font-medium', 'hover:text-slate-600');
      tab.classList.add('text-slate-900', 'font-semibold');
      // インジケーターバーを、選択したタブへ移す
      tab.appendChild(bar);
      if (panel) panel.classList.remove('hidden');
    } else {
      tab.setAttribute('aria-selected', 'false');
      tab.setAttribute('tabindex', '-1');
      tab.classList.remove('text-slate-900', 'font-semibold');
      if (!tab.disabled) {
        tab.classList.add('text-slate-400', 'font-medium', 'hover:text-slate-600');
      }
      if (panel) panel.classList.add('hidden');
    }
  });
}
```
