# Toast / Notification

> トースト通知コンポーネント仕様。
> Tailwind CSS 4

---

## 1. 原則

- **操作結果のフィードバック**: ユーザーの操作に対する結果を一時的に通知する。保存成功、エラー発生等
- **非侵入的**: ユーザーの作業フローを中断しない。モーダルと異なり、操作を要求しない
- **自動消去**: 情報提供型（success / info）は一定時間で自動的に消える。エラー型は手動で閉じるまで残す
- **スタック表示**: 複数のトーストは上に積み重ねて表示する。古いものが上、新しいものが下

---

## 2. 解剖

```
+----------------------------------------------------+
|  [Icon]  メッセージテキスト              [x] 閉じる  |
|          補足テキスト（オプション）                    |
+----------------------------------------------------+
```

| パーツ | 役割 | 必須 |
|--------|------|------|
| Container | トースト本体。背景色・ボーダー・シャドウを持つ | Yes |
| Status Icon | 通知の種類を視覚的に示すアイコン（チェック、警告等） | Yes |
| Message | 主要なメッセージテキスト | Yes |
| Description | 補足説明テキスト | No |
| Close Button | 手動で閉じるためのボタン | Yes |
| Action Button | トーストから直接実行できるアクション（「元に戻す」等） | No |
| Progress Bar | 自動消去までの残り時間を示すバー | No |

---

## 3. パターン

### 3-1. 種類

| 種類 | アイコン | 配色 | 用途 |
|------|----------|------|------|
| Success | チェックマーク | `bg-emerald-50 border-emerald-200 text-emerald-800` | 操作成功（保存完了、送信成功等） |
| Error | 警告マーク | `bg-red-50 border-red-200 text-red-800` | 操作失敗（保存エラー、通信エラー等） |
| Warning | 注意マーク | `bg-amber-50 border-amber-200 text-amber-800` | 注意喚起（容量不足、期限接近等） |
| Info | 情報マーク | `bg-primary-50 border-primary-200 text-primary-800` | 一般的な情報通知（更新あり等） |

### 3-2. バリエーション

| バリエーション | 説明 | 用途 |
|----------------|------|------|
| シンプル | メッセージのみ | 短い通知（「保存しました」） |
| 説明付き | メッセージ + 補足テキスト | 詳しい説明が必要な場合 |
| アクション付き | メッセージ + アクションボタン | 「元に戻す」等の操作を提供 |

### 3-3. 表示位置

| 位置 | クラス | 用途 |
|------|--------|------|
| 右上 | `fixed top-4 right-4` | デスクトップの標準位置（推奨） |
| 上中央 | `fixed top-4 left-1/2 -translate-x-1/2` | 注目させたい場合 |
| 下中央 | `fixed bottom-4 left-1/2 -translate-x-1/2` | モバイルの標準位置 |

---

## 4. 振る舞い

### 4-1. 表示・消去

| 動作 | ルール |
|------|--------|
| 表示アニメーション | 右からスライドイン + フェードイン（`translateX(100%)` → `translateX(0)`） |
| 自動消去 | Success / Info: 5秒後に自動消去。Error / Warning: 手動閉じのみ |
| 手動閉じ | `x` ボタンクリック、または Escape キー（フォーカス中） |
| 消去アニメーション | フェードアウト + スライドアウト |
| ホバー中・フォーカス中 | 自動消去のタイマーを一時停止する。離れたら、残りの時間から再開する |

### 4-2. スタック

- 同時に表示するトーストは最大5つまで
- 5つを超えた場合、最も古いトーストを消去する
- トースト間の間隔は `gap-3`（12px）

### 4-3. 永続性

- ページ遷移（SPA のルート変更）後もトーストは維持する
- ただし、フルページリロードでは消去される

---

## 5. アクセシビリティ

| 項目 | 要件 |
|------|------|
| Role | Success / Info: `role="status"` + `aria-live="polite"`。Error / Warning: `role="alert"` + `aria-live="assertive"`。どちらも `aria-atomic="true"` を付けて、トースト全体をまとめて読み上げる |
| コンテナ | `role="region"` + `aria-label="通知"` + `aria-live="polite"`。ページの最初から置き、トーストはその中に足す。読み上げの対象になる領域は、中身が変わる前からページにある必要がある |
| 閉じるボタン | `aria-label="閉じる"` を付与。フォームの中に置いても送信しないよう `type="button"` にする |
| フォーカス管理 | トースト表示時にフォーカスを移動しない（非侵入的） |
| 閉じたあとのフォーカス | 見本はフォーカスを動かさない。トーストの中にフォーカスがあるまま閉じると、フォーカスの位置が失われる。続けて操作する要素が決まっている画面では、閉じたあとにその要素へ `focus()` する |
| キーボード | フォーカス中に Escape で閉じる |
| 自動消去 | スクリーンリーダーが読み上げるのに十分な時間（最低5秒）を確保 |
| コントラスト | テキスト・アイコンは WCAG AA (4.5:1) を満たす |
| モーション | `prefers-reduced-motion` 時はアニメーションを無効にする |

### 禁止事項

> 共通: `foundations/prohibited.md`「カラー」参照

- トーストを唯一のエラー通知手段にすること（フォームバリデーションは入力欄直下に表示）
- 色だけで通知の種類を伝達すること（アイコンを必ず併用）
- 重要な操作の確認にトーストを使うこと（モーダルを使用する）
- 自動消去時間を3秒未満にすること

---

## 6. Tailwind サンプル

> primary カラーの具体値は `foundations/theme.md` を参照。
> トーストは、表示するまで DOM に置かない。§6-2〜§6-6 の見本は `<template>` に入れてあり、§6-8 の `showToast` が、コンテナ（§6-1）の中に出す。

### 6-1. トーストコンテナ（表示位置）

```html contract
<!-- 右上固定のトーストコンテナ。ページの最初から、<body> の直下の、モーダルより後ろに置いておく。
     sm: 未満は、左右に 16px を空けて画面の幅に合わせる -->
<div id="toast-container" role="region" aria-label="通知" aria-live="polite"
  class="fixed top-4 right-4 left-4 z-50 flex flex-col gap-3 sm:left-auto sm:w-full sm:max-w-sm">
  <!-- ここにトーストが追加される -->
</div>
```

### 6-2. Success

```html contract
<template id="toast-success">
  <div role="status" aria-live="polite" aria-atomic="true"
    class="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-lg shadow-sm transition-all duration-300 ease-out motion-reduce:transition-none">
    <svg class="w-6 h-6 text-emerald-600 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
      <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"/>
    </svg>
    <div class="flex-1 min-w-0 break-words">
      <p class="text-sm font-medium text-emerald-800">保存しました</p>
    </div>
    <button type="button" onclick="closeToast(this)" aria-label="閉じる" class="text-emerald-600 hover:text-emerald-700 transition-colors flex-shrink-0">
      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
      </svg>
    </button>
  </div>
</template>
```

### 6-3. Error

```html
<template id="toast-error">
  <div role="alert" aria-live="assertive" aria-atomic="true"
    class="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-lg shadow-sm transition-all duration-300 ease-out motion-reduce:transition-none">
    <svg class="w-6 h-6 text-red-600 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
      <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clip-rule="evenodd"/>
    </svg>
    <div class="flex-1 min-w-0 break-words">
      <p class="text-sm font-medium text-red-800">保存に失敗しました</p>
      <p class="text-sm text-red-700 mt-0.5">ネットワーク接続を確認して再度お試しください</p>
    </div>
    <button type="button" onclick="closeToast(this)" aria-label="閉じる" class="text-red-600 hover:text-red-700 transition-colors flex-shrink-0">
      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
      </svg>
    </button>
  </div>
</template>
```

### 6-4. Warning

```html
<template id="toast-warning">
  <div role="alert" aria-live="assertive" aria-atomic="true"
    class="flex items-center gap-3 p-4 bg-amber-50 border border-amber-200 rounded-lg shadow-sm transition-all duration-300 ease-out motion-reduce:transition-none">
    <svg class="w-6 h-6 text-amber-600 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
      <path fill-rule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clip-rule="evenodd"/>
    </svg>
    <div class="flex-1 min-w-0 break-words">
      <p class="text-sm font-medium text-amber-800">ストレージ容量が残りわずかです</p>
      <p class="text-sm text-amber-700 mt-0.5">残り容量: 120MB / 5GB</p>
    </div>
    <button type="button" onclick="closeToast(this)" aria-label="閉じる" class="text-amber-600 hover:text-amber-700 transition-colors flex-shrink-0">
      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
      </svg>
    </button>
  </div>
</template>
```

### 6-5. Info

```html
<template id="toast-info">
  <div role="status" aria-live="polite" aria-atomic="true"
    class="flex items-center gap-3 p-4 bg-primary-50 border border-primary-200 rounded-lg shadow-sm transition-all duration-300 ease-out motion-reduce:transition-none">
    <svg class="w-6 h-6 text-primary-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
      <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clip-rule="evenodd"/>
    </svg>
    <div class="flex-1 min-w-0 break-words">
      <p class="text-sm font-medium text-primary-800">新しいアップデートがあります</p>
    </div>
    <button type="button" onclick="closeToast(this)" aria-label="閉じる" class="text-primary-500 hover:text-primary-700 transition-colors flex-shrink-0">
      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
      </svg>
    </button>
  </div>
</template>
```

### 6-6. アクション付き（元に戻す）

```html
<template id="toast-undo">
  <div role="status" aria-live="polite" aria-atomic="true"
    class="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-lg shadow-sm transition-all duration-300 ease-out motion-reduce:transition-none">
    <svg class="w-6 h-6 text-emerald-600 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
      <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"/>
    </svg>
    <div class="flex-1 min-w-0 break-words">
      <p class="text-sm font-medium text-emerald-800">アイテムを削除しました</p>
      <!-- 元に戻す処理を呼んでから、トーストを閉じる -->
      <button type="button" onclick="closeToast(this)" class="mt-1 text-sm font-medium text-emerald-700 underline hover:text-emerald-900 transition-colors">
        元に戻す
      </button>
    </div>
    <button type="button" onclick="closeToast(this)" aria-label="閉じる" class="text-emerald-600 hover:text-emerald-700 transition-colors flex-shrink-0">
      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
      </svg>
    </button>
  </div>
</template>
```

### 6-7. 表示する

```html contract
<!-- 表示の例。アプリでは、保存の成功や失敗が分かったところで showToast を呼ぶ -->
<button type="button" onclick="showToast('toast-success')"
  class="bg-white text-slate-700 border border-slate-200 h-10 px-4 rounded-lg text-[1rem] font-medium hover:bg-gray-50 transition-colors relative after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2">
  Success を表示
</button>
```

種類とメッセージは、`showToast` の引数で変える。

```html
<div class="flex flex-wrap gap-3">
  <!-- 1 つ目の引数は、出すトーストの <template> の id -->
  <button type="button" onclick="showToast('toast-error')"
    class="bg-white text-slate-700 border border-slate-200 h-10 px-4 rounded-lg text-[1rem] font-medium hover:bg-gray-50 transition-colors relative after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2">
    Error を表示
  </button>
  <!-- 2 つ目の引数を渡すと、メッセージを差し替える -->
  <button type="button" onclick="showToast('toast-success', 'プロフィールを更新しました')"
    class="bg-white text-slate-700 border border-slate-200 h-10 px-4 rounded-lg text-[1rem] font-medium hover:bg-gray-50 transition-colors relative after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2">
    メッセージを差し替えて表示
  </button>
</div>
```

### 6-8. JavaScript（表示・自動消去・閉じる）

> §6-1〜§6-7 の HTML は、この JavaScript と組で使う。

```javascript contract
// Success / Info（role="status"）を自動で消すまでの時間（ミリ秒）
var TOAST_DURATION = 5000;
// 同時に出すトーストの上限
var TOAST_MAX = 5;

// トーストを出す。templateId は、トーストの HTML を入れた <template> の id。
// message を渡すと、メッセージ（最初の <p>）を差し替える。出したトーストの要素を返す
function showToast(templateId, message) {
  var container = document.getElementById('toast-container');
  var toast = document.getElementById(templateId).content.firstElementChild.cloneNode(true);
  // 文字は textContent で入れる。HTML として解釈させない
  if (message) toast.querySelector('p').textContent = message;

  // 上限を超える分は、古いもの（上にあるもの）から消す。消える途中のものは数えない
  var shown = Array.prototype.filter.call(container.children, function(el) { return !el._closing; });
  while (shown.length >= TOAST_MAX) removeToast(shown.shift());

  // 右の外に置いてから入れ、class を外して、スライドイン + フェードインさせる
  toast.classList.add('translate-x-full', 'opacity-0');
  container.appendChild(toast);
  toast.offsetWidth; // 起点の位置を反映させる
  toast.classList.remove('translate-x-full', 'opacity-0');

  // Success / Info は 5 秒後に消す。ホバー中とフォーカス中はタイマーを止め、離れたら残りの時間から再開する
  if (toast.getAttribute('role') === 'status') {
    var remaining = TOAST_DURATION;
    var startedAt = null; // タイマーを動かし始めた時刻。止めている間は null
    var hovered = false;
    var focused = false;
    var updateTimer = function() {
      var paused = hovered || focused;
      if (paused && startedAt !== null) {
        clearTimeout(toast._timer);
        remaining -= Date.now() - startedAt;
        startedAt = null;
      } else if (!paused && startedAt === null) {
        startedAt = Date.now();
        toast._timer = setTimeout(function() { closeToast(toast); }, remaining);
      }
    };
    toast.addEventListener('mouseenter', function() { hovered = true; updateTimer(); });
    toast.addEventListener('mouseleave', function() { hovered = false; updateTimer(); });
    toast.addEventListener('focusin', function() { focused = true; updateTimer(); });
    toast.addEventListener('focusout', function() { focused = false; updateTimer(); });
    updateTimer();
  }
  return toast;
}

// トーストを DOM から外す
function removeToast(toast) {
  clearTimeout(toast._timer);
  toast.remove();
}

// トーストを閉じる。el は、トーストか、その中の要素（閉じるボタンなど）
function closeToast(el) {
  var toast = el.closest('[role="status"], [role="alert"]');
  if (!toast || toast._closing) return;
  toast._closing = true;
  clearTimeout(toast._timer);
  // 消える途中のトーストを、操作と Tab の対象から外す
  toast.inert = true;

  // フェードアウト + スライドアウトしてから外す。transition が無効（prefers-reduced-motion）ならすぐに外す
  var style = getComputedStyle(toast);
  var wait = style.transitionProperty === 'none' ? 0 : parseFloat(style.transitionDuration) * 1000;
  toast.classList.remove('ease-out');
  toast.classList.add('ease-in', 'translate-x-full', 'opacity-0');
  setTimeout(function() { removeToast(toast); }, wait);
}

// フォーカスがトーストの中にあるとき、Escape で閉じる。
// キャプチャで受けて、処理した Escape を外側の部品（Modal や Drawer）に渡さない
document.addEventListener('keydown', function(e) {
  if (e.key !== 'Escape') return;
  var toast = e.target.closest('#toast-container > *');
  if (!toast) return;
  closeToast(toast);
  e.stopPropagation();
}, true);
```

> - `prefers-reduced-motion` 対応: トーストの `motion-reduce:transition-none` が、スライドとフェードを止める。
> - `translate-x-full`・`opacity-0`・`ease-in` は JS で付け外しする。Tailwind のビルドで、この JS を class の検出対象に含める。
> - メッセージを包む要素の `min-w-0 break-words` は、空白のない長い文字列（ファイル名や URL）を折り返す。外すと、`×` がトーストの外へ押し出される。
> - メッセージは短くする。`showToast` に、サーバーのエラー文のような長い文字列をそのまま渡さない。長いと、トーストが画面からはみ出して、`×` に届かなくなることがある。
> - 高さの低い画面（スマートフォンの横向きなど）では、下のトーストが画面の外に出て、Success と Info は見えないまま消えることがある。こうした画面で重ねて出すなら、`TOAST_MAX` を小さくする。
> - コンテナは `<body>` の直下で、モーダル（`components/modal.md`）より後ろに置く。トーストとモーダルは同じ `z-50` なので、後ろに置いたほうが上に重なる。前に置くと、モーダルと重なったトーストの `×` が、モーダルの下に隠れる。
> - モーダルを開いている間も、トーストは読み上げられ、Tab で届き、`×` で閉じられる（`components/modal.md` §6-4 の `MODAL_KEEP`）。コンテナの id を変えるときは、`MODAL_KEEP` も合わせる。
> - 見た目だけを確かめるときは、`<template>` の中身（トーストの `<div>`）を、コンテナの中に直接置く。
> - React や Vue へ写すときは、表示中のトーストの一覧を状態で持ち、タイマーもそこで管理する。コンテナ（§6-1）は、一覧が空のときもページに置いたままにする。
