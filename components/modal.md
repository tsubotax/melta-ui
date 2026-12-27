# モーダル (Modal)

モーダルコンポーネント仕様。Tailwind CSS 4

---

## 1. 原則

| # | 原則 | 説明 |
|---|------|------|
| 1 | 中断を最小限に | モーダルはユーザーの作業フローを一時的に中断する。本当に必要な場面だけで使い、インラインで解決できる操作には使わない。 |
| 2 | 目的を絞る | 1 モーダル = 1 タスク。複数の目的を詰め込まない。 |
| 3 | 脱出経路を常に提供 | 閉じるボタン・オーバーレイクリック・Escape キーの 3 経路を必ず用意する。 |
| 4 | コンテキストの保持 | モーダルを閉じたとき、背面のページ状態が失われてはならない。スクロール位置・入力途中のデータを維持する。 |

---

## 2. 解剖

```
┌──────────────────────────────────────────── Overlay (黒 50%) ─┐
│                                                                │
│   ┌────────────────────────── Dialog ──────────────────────┐   │
│   │  [Header]  タイトル                        [×] 閉じる  │   │
│   │────────────────────────────────────────────────────────│   │
│   │                                                        │   │
│   │  [Body]                                                │   │
│   │   コンテンツ領域                                       │   │
│   │                                                        │   │
│   │────────────────────────────────────────────────────────│   │
│   │  [Footer]                    [キャンセル] [実行ボタン]  │   │
│   └────────────────────────────────────────────────────────┘   │
│                                                                │
└────────────────────────────────────────────────────────────────┘
```

| パーツ | 要素 | 必須 | 説明 |
|--------|------|:----:|------|
| Overlay | `<div>` | Yes | 背面コンテンツを覆う半透明レイヤー。クリックでモーダルを閉じる。 |
| Dialog | `<div role="dialog">` | Yes | モーダル本体コンテナ。`aria-modal="true"` を付与。 |
| Header | 見出し + 閉じるボタン | Yes | `<h2>` で見出し、右端に `×` ボタン。 |
| Body | 自由コンテンツ | Yes | テキスト・フォーム・リストなど用途に応じた内容。 |
| Footer | アクションボタン群 | No | 確認・キャンセルなどのボタンを右寄せで配置。 |

---

## 3. パターン

### 3-1. 確認ダイアログ

```
┌────────────────────────────────────────┐
│  このアイテムを削除しますか？    [×]   │
│────────────────────────────────────────│
│  この操作は取り消せません。            │
│  選択したアイテムを完全に削除します。  │
│────────────────────────────────────────│
│              [キャンセル] [削除する]    │
└────────────────────────────────────────┘
```

- 破壊的操作の最終確認に使用
- 主ボタンに `bg-red-600` を適用し、危険であることを視覚的に伝える
- 本文で「何が起きるか」を具体的に説明する

### 3-2. フォームモーダル

```
┌────────────────────────────────────────┐
│  アイテムを追加                  [×]   │
│────────────────────────────────────────│
│  タイトル  [________________________]  │
│  説明      [________________________]  │
│            [________________________]  │
│────────────────────────────────────────│
│              [キャンセル] [保存する]    │
└────────────────────────────────────────┘
```

- 簡易なデータ入力・編集に使用
- フィールド数は最大 5 つ程度に抑える。多い場合はページ遷移を検討
- 送信後はモーダルを閉じ、一覧を更新する

### 3-3. アラートモーダル

```
┌────────────────────────────────────────┐
│  ⚠ 注意                         [×]   │
│────────────────────────────────────────│
│  保存されていない変更があります。      │
│  ページを離れると変更は失われます。    │
│────────────────────────────────────────│
│              [戻る] [ページを離れる]    │
└────────────────────────────────────────┘
```

- システムからの重要な通知に使用
- `role="alertdialog"` を付与し、スクリーンリーダーに即座に読み上げさせる
- オーバーレイクリックでは閉じない（明示的なボタン操作を要求）

### 3-4. サイズバリエーション

| サイズ | max-width クラス | 用途 |
|--------|-----------------|------|
| Small | `max-w-sm` (384px) | 確認ダイアログ・シンプルなアラート |
| Medium | `max-w-lg` (512px) | フォーム入力・標準的なコンテンツ |
| Large | `max-w-2xl` (672px) | 複雑なフォーム・プレビュー表示 |
| Full | `max-w-5xl` (1024px) | テーブル・大量データの表示 |

---

## 4. 振る舞い

### 4-1. 開閉トリガー

| トリガー | 動作 | 備考 |
|----------|------|------|
| ボタンクリック | モーダルを開く | トリガーボタンに `aria-haspopup="dialog"` を付与 |
| `×` ボタンクリック | モーダルを閉じる | |
| オーバーレイクリック | モーダルを閉じる | アラートモーダルでは無効化 |
| `Escape` キー | モーダルを閉じる | かな漢字変換を取り消す Escape では閉じない |
| フォーム送信成功 | モーダルを閉じる | 成功時のみ。バリデーションエラー時は開いたまま |

### 4-2. フォーカス管理

1. モーダルが開いたとき、フォーカスをモーダル内の最初のフォーカス可能な要素に移動する
2. モーダル内でフォーカスをトラップする（Tab / Shift+Tab でモーダル外に出ない）。表示中の通知（トースト）は例外で、その中のボタンにも Tab で届く
3. モーダルを閉じたとき、フォーカスをトリガー要素に戻す
4. モーダルが開いている間、モーダルの外の要素を `inert` にする（Tab・クリック・読み上げの対象から外す）。通知のコンテナ（`components/toast.md` の `#toast-container`）は除く

### 4-3. フレームワーク連携

フレームワーク固有の実装は `foundations/theme.md` の Tech Stack に従う。

### 4-4. モーダルの重ね表示

- モーダルの上にモーダルを重ねることは **原則禁止**
- どうしても必要な場合は最大 2 層まで。背面モーダルは `pointer-events-none` で操作不可にする
- z-index は Overlay: `z-40`、Dialog: `z-50` を基準とし、2 層目は `z-60` / `z-70` を使用

---

## 5. アクセシビリティ

| 項目 | 要件 |
|------|------|
| Role | `role="dialog"`（通常）/ `role="alertdialog"`（アラート） |
| aria-modal | `aria-modal="true"` を Dialog に付与 |
| aria-labelledby | Header の見出し `id` を参照 |
| aria-describedby | Body に補足テキストがある場合、その `id` を参照 |
| フォーカストラップ | モーダル内でフォーカスを循環させる。表示中の通知（トースト）のボタンも、循環に含める |
| 背面 | モーダル表示中は、モーダルの外の要素を `inert` にする。フォーカストラップと合わせて、背面にフォーカスを移さない。通知のコンテナ（`components/toast.md` の `#toast-container`）は除き、開いている間の通知も、読み上げて、閉じられるようにする |
| Escape キー | モーダルを閉じる |
| 背面スクロール | モーダル表示中は `body` を `overflow: hidden` にして、背面スクロールを防止 |

> 共通: prohibited.md「モーダル」参照

---

## 6. Tailwind サンプル

### 6-1. 確認ダイアログ

```html contract=confirmation
<!-- モーダルを開くトリガーボタン -->
<button
  type="button"
  aria-haspopup="dialog"
  onclick="openModal('confirm-modal', this)"
  class="h-10 px-4 text-[1rem] font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors relative after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2">
  削除する
</button>

<!-- モーダル本体。<body> の直下に置き、閉じている間は hidden にする -->
<div id="confirm-modal" class="hidden">
  <!-- Overlay（クリックで閉じる） -->
  <div class="fixed inset-0 bg-black/50 z-40" onclick="closeModal('confirm-modal')"></div>
  <!-- Dialog。外側のクリックを Overlay に通すため pointer-events-none にし、中の箱で pointer-events-auto に戻す。
       中身が画面より高いときは、Dialog の中をスクロールする（overflow-y-auto）。
       箱の上下は *:my-auto で中央に置く。items-center で置くと、高い箱の上が画面の外に切れて届かない -->
  <div role="dialog" aria-modal="true" aria-labelledby="modal-title"
    class="fixed inset-0 flex justify-center z-50 p-4 overflow-y-auto *:my-auto pointer-events-none">
    <div class="bg-white rounded-xl shadow-xl w-full max-w-sm pointer-events-auto">
      <!-- Header -->
      <div class="flex items-center justify-between px-6 py-4 border-b border-slate-200">
        <h2 id="modal-title" class="text-lg font-semibold text-slate-900">このアイテムを削除しますか？</h2>
        <button type="button" onclick="closeModal('confirm-modal')" aria-label="閉じる" class="text-slate-500 hover:text-body rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/50 transition-colors">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
          </svg>
        </button>
      </div>
      <!-- Body -->
      <div class="px-6 py-4">
        <p class="text-sm text-body leading-relaxed">この操作は取り消せません。選択したアイテムを完全に削除します。</p>
      </div>
      <!-- Footer -->
      <div class="px-6 py-4 border-t border-slate-200 flex justify-end gap-3">
        <button type="button" onclick="closeModal('confirm-modal')" class="h-10 px-4 text-[1rem] font-medium text-body rounded-lg hover:bg-gray-100 transition-colors relative after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2">キャンセル</button>
        <!-- 削除の処理を呼んでから、モーダルを閉じる -->
        <button type="button" onclick="closeModal('confirm-modal')" class="h-10 px-4 text-[1rem] font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors relative after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2">削除する</button>
      </div>
    </div>
  </div>
</div>
```

### 6-2. フォームモーダル

```html
<!-- モーダルを開くトリガーボタン -->
<button
  type="button"
  aria-haspopup="dialog"
  onclick="openModal('form-modal', this)"
  class="h-10 px-4 text-[1rem] font-medium text-white bg-primary-500 rounded-lg hover:bg-primary-700 transition-colors relative after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2">
  アイテムを追加
</button>

<!-- モーダル本体。<body> の直下に置き、閉じている間は hidden にする -->
<div id="form-modal" class="hidden">
  <!-- Overlay（クリックで閉じる） -->
  <div class="fixed inset-0 bg-black/50 z-40" onclick="closeModal('form-modal')"></div>
  <!-- Dialog。外側のクリックを Overlay に通すため pointer-events-none にし、中の箱で pointer-events-auto に戻す。
       中身が画面より高いときは、Dialog の中をスクロールする（overflow-y-auto）。
       箱の上下は *:my-auto で中央に置く。items-center で置くと、高い箱の上が画面の外に切れて届かない -->
  <div role="dialog" aria-modal="true" aria-labelledby="form-modal-title"
    class="fixed inset-0 flex justify-center z-50 p-4 overflow-y-auto *:my-auto pointer-events-none">
    <div class="bg-white rounded-xl shadow-xl w-full max-w-lg pointer-events-auto">
      <!-- Header -->
      <div class="flex items-center justify-between px-6 py-4 border-b border-slate-200">
        <h2 id="form-modal-title" class="text-lg font-semibold text-slate-900">アイテムを追加</h2>
        <button type="button" onclick="closeModal('form-modal')" aria-label="閉じる" class="text-slate-500 hover:text-body rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/50 transition-colors">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
          </svg>
        </button>
      </div>
      <!-- Body -->
      <form action="/items" method="post">
        <div class="px-6 py-4 space-y-4">
          <!-- タイトル -->
          <div>
            <label for="item-title" class="block text-sm font-medium text-slate-700 mb-1">タイトル</label>
            <input
              type="text"
              id="item-title"
              name="title"
              required
              class="w-full rounded-lg border border-slate-300 px-3 py-2 text-base text-slate-900 placeholder:text-slate-500 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/50 outline-none transition-colors"
              placeholder="タイトルを入力" />
          </div>
          <!-- 説明 -->
          <div>
            <label for="item-description" class="block text-sm font-medium text-slate-700 mb-1">説明</label>
            <textarea
              id="item-description"
              name="description"
              rows="3"
              class="w-full rounded-lg border border-slate-300 px-3 py-2 text-base text-slate-900 placeholder:text-slate-500 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/50 outline-none transition-colors resize-y"
              placeholder="説明を入力"></textarea>
          </div>
        </div>
        <!-- Footer -->
        <div class="px-6 py-4 border-t border-slate-200 flex justify-end gap-3">
          <button type="button" onclick="closeModal('form-modal')" class="h-10 px-4 text-[1rem] font-medium text-body rounded-lg hover:bg-gray-100 transition-colors relative after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2">キャンセル</button>
          <button type="submit" class="h-10 px-4 text-[1rem] font-medium text-white bg-primary-500 rounded-lg hover:bg-primary-700 transition-colors relative after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2">保存する</button>
        </div>
      </form>
    </div>
  </div>
</div>
```

### 6-3. アラートモーダル

```html
<!-- モーダルを開くトリガーボタン。アプリでは、保存していない変更を残したままページを離れようとしたときに開く -->
<button
  type="button"
  aria-haspopup="dialog"
  onclick="openModal('alert-modal', this)"
  class="h-10 px-4 text-[1rem] font-medium text-body rounded-lg hover:bg-gray-100 transition-colors relative after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2">
  一覧に戻る
</button>

<!-- モーダル本体。<body> の直下に置き、閉じている間は hidden にする -->
<div id="alert-modal" class="hidden">
  <!-- Overlay（クリックで閉じない） -->
  <div class="fixed inset-0 bg-black/50 z-40"></div>
  <!-- Dialog。外側のクリックを Overlay に通すため pointer-events-none にし、中の箱で pointer-events-auto に戻す。
       中身が画面より高いときは、Dialog の中をスクロールする（overflow-y-auto）。
       箱の上下は *:my-auto で中央に置く。items-center で置くと、高い箱の上が画面の外に切れて届かない -->
  <div role="alertdialog" aria-modal="true" aria-labelledby="alert-modal-title" aria-describedby="alert-modal-desc"
    class="fixed inset-0 flex justify-center z-50 p-4 overflow-y-auto *:my-auto pointer-events-none">
    <div class="bg-white rounded-xl shadow-xl w-full max-w-sm pointer-events-auto">
      <!-- Header -->
      <div class="flex items-center justify-between px-6 py-4 border-b border-slate-200">
        <div class="flex items-center gap-2">
          <svg class="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
              d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
          </svg>
          <h2 id="alert-modal-title" class="text-lg font-semibold text-slate-900">注意</h2>
        </div>
        <button type="button" onclick="closeModal('alert-modal')" aria-label="閉じる" class="text-slate-500 hover:text-body rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/50 transition-colors">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
          </svg>
        </button>
      </div>
      <!-- Body -->
      <div id="alert-modal-desc" class="px-6 py-4">
        <p class="text-sm text-body leading-relaxed">保存されていない変更があります。ページを離れると変更は失われます。</p>
      </div>
      <!-- Footer -->
      <div class="px-6 py-4 border-t border-slate-200 flex justify-end gap-3">
        <button type="button" onclick="closeModal('alert-modal')" class="h-10 px-4 text-[1rem] font-medium text-body rounded-lg hover:bg-gray-100 transition-colors relative after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2">戻る</button>
        <!-- ページを離れる処理を呼ぶ -->
        <button type="button" onclick="closeModal('alert-modal')" class="h-10 px-4 text-[1rem] font-medium text-white bg-amber-600 rounded-lg hover:bg-amber-700 transition-colors relative after:absolute after:inset-x-0 after:top-1/2 after:h-11 after:-translate-y-1/2">ページを離れる</button>
      </div>
    </div>
  </div>
</div>
```

### 6-4. JavaScript（開閉・フォーカス管理）

> §6-1〜§6-3 の HTML は、この JavaScript と組で使う。

```javascript contract=confirmation
// 開いているモーダル。モーダルは重ねない（§4-4）ので、1 つだけ
var currentModal = null;

// モーダルを開いている間も、操作と読み上げの対象に残す要素。通知（トースト）のコンテナだけにする
var MODAL_KEEP = '#toast-container';

// root の中の、Tab で止まる要素を集める（非表示・無効・inert の中・tabindex が負のものを除く）
function modalFocusable(root) {
  return Array.prototype.filter.call(
    root.querySelectorAll(
      'a[href], button, input, select, textarea, details > summary:first-of-type, iframe, ' +
      'audio[controls], video[controls], [contenteditable]:not([contenteditable="false"]), [tabindex]'
    ),
    function(el) {
      return !el.matches(':disabled') && !el.closest('[inert]') &&
        // contenteditable の要素は、Tab で止まるのに tabIndex が -1 と返る。属性で負を指定したものだけを除く
        !(el.hasAttribute('tabindex') && el.tabIndex < 0) &&
        // 閉じた <details> の中身は、大きさを持っていても Tab で止まらない
        !el.closest('details:not([open]) > :not(summary:first-of-type)') &&
        el.getClientRects().length > 0 && getComputedStyle(el).visibility === 'visible';
    }
  );
}

// モーダルの外にある要素（背面）を集める。<body> から下りて、モーダルと通知のコンテナは残し、
// そこへ続く枝には入って、それ以外を集める。
// 通知のコンテナを inert にすると、開いている間に出た通知が読み上げられず、閉じることもできない
function modalBackground(modal) {
  var background = [];
  var collect = function(parent) {
    Array.prototype.forEach.call(parent.children, function(el) {
      if (el === modal || el.matches(MODAL_KEEP)) return;
      if (el.contains(modal) || el.querySelector(MODAL_KEEP)) { collect(el); return; }
      // すでに inert の要素は数えない。閉じるときに、ほかの部品が付けた inert まで外さないため
      if (!el.inert) background.push(el);
    });
  };
  collect(document.body);
  return background;
}

// モーダルを開く。trigger は開いたボタンで、閉じたときにフォーカスを戻す相手
function openModal(id, trigger) {
  var modal = document.getElementById(id);
  if (!modal || modal === currentModal) return;

  trigger = trigger || document.activeElement;
  // 別のモーダルを開いているときは、それを閉じてから開く。フォーカスを戻す相手は、先のモーダルから引き継ぐ
  if (currentModal) {
    trigger = currentModal._trigger;
    // 切り替えの途中では、背面のボタンにフォーカスを戻さない
    currentModal._trigger = null;
    closeModal(currentModal.id);
  }
  currentModal = modal;
  modal._trigger = trigger;
  // 背面を inert にして、Tab・クリック・読み上げの対象から外す
  modal._background = modalBackground(modal);
  modal._background.forEach(function(el) { el.inert = true; });
  document.body.style.overflow = 'hidden';
  modal.classList.remove('hidden');

  // モーダルの中の、最初のフォーカスできる要素へ
  var first = modalFocusable(modal)[0];
  if (first) first.focus();
}

function closeModal(id) {
  var modal = document.getElementById(id);
  if (!modal || modal !== currentModal) return;

  currentModal = null;
  modal.classList.add('hidden');
  modal._background.forEach(function(el) { el.inert = false; });
  document.body.style.overflow = '';
  // 開いたボタンにフォーカスを戻す
  if (modal._trigger) modal._trigger.focus();
}

document.addEventListener('keydown', function(e) {
  var modal = currentModal;
  if (!modal) return;

  // Escape で閉じる。かな漢字変換を取り消す Escape では閉じない
  if (e.key === 'Escape') {
    if (!e.isComposing && e.keyCode !== 229) closeModal(modal.id);
    return;
  }
  if (e.key !== 'Tab') return;

  // フォーカストラップ: Tab と Shift+Tab を、モーダルと、表示中の通知の中で循環させる
  var focusable = modalFocusable(document.body).filter(function(el) {
    return modal.contains(el) || el.closest(MODAL_KEEP);
  });
  if (focusable.length === 0) { e.preventDefault(); return; }
  var first = focusable[0];
  var last = focusable[focusable.length - 1];
  var active = document.activeElement;
  var inside = modal.contains(active) || !!active.closest(MODAL_KEEP);
  // 端にいるか、端を越えていたら、反対の端へ移す。
  // Tab で止まらない要素（メニューのアイテムなど）にフォーカスがあるときのために、文書の順でも比べる
  if (e.shiftKey) {
    if (!inside || active === first || (first.compareDocumentPosition(active) & Node.DOCUMENT_POSITION_PRECEDING)) {
      e.preventDefault();
      last.focus();
    }
  } else {
    if (!inside || active === last || (last.compareDocumentPosition(active) & Node.DOCUMENT_POSITION_FOLLOWING)) {
      e.preventDefault();
      first.focus();
    }
  }
});
```

> - モーダルは `<body>` の直下に置く。親に `transform` や `filter` があると、`fixed` が画面ではなくその親を基準にして、位置がずれる。
> - モーダルは 1 つずつ開く（§4-4）。開いている間に別のモーダルを `openModal` で開くと、先のモーダルを閉じてから開く。閉じたときにフォーカスを戻す相手は、先のモーダルを開いたボタンになる。2 層に重ねる場合は、この見本では扱わない。
> - `inert` にするのは、開いた時点でモーダルの外にある要素。開いたあとに背面へ足した要素は `inert` にならず、Tab で届くことがある。開いている間に背面へ要素を足す画面では、足す側で `inert` を付ける。
> - 通知のコンテナ（`MODAL_KEEP`。`components/toast.md` の `#toast-container`）だけは `inert` にしない。開いている間に出たトーストも読み上げられ、Tab で届き、`×` で閉じられる。トーストのコンテナに別の id を使うときは、`MODAL_KEEP` を合わせる。モーダルの中の操作で起きたエラーは、モーダルの中に出す。
> - Tab は、`modalFocusable` が数えた要素の最初と最後で折り返す。数えるのは、リンク・ボタン・入力欄・`<summary>`・`contenteditable` の欄・`tabindex` を付けた要素・`<iframe>`・`controls` 付きの `<audio>` と `<video>`。モーダルの最後には、Footer のボタンのような、Tab で 1 回だけ止まる要素を置く。中にいくつも操作部品を持つ部品（再生プレーヤー、`<iframe>`、ラジオボタンの組）が最後にあると、その一部に Tab で届かなかったり、フォーカスがいったんモーダルの外（ブラウザのアドレスバーなど）へ出たりする。
> - モーダルの中に、それだけでスクロールする領域（`max-h-*` と `overflow-y-auto` を付けた本文など）を置くときは、その領域に `tabindex="0"`・`role="region"`・`aria-label` を付ける。付けないと、Tab でその領域に入れず、キーボードでスクロールできない。
> - `tabindex` に正の値（`tabindex="1"` など）は使わない。Tab の順が文書の順と変わり、折り返す位置がずれる。
> - Dropdown のアイテムから開くときは、`trigger` に、メニューを開いたボタンを渡す（例: `openModal('confirm-modal', document.getElementById('menu-trigger'))`）。アイテムはメニューと一緒に隠れるので、アイテムにはフォーカスを戻せない。
> - Sidebar の Drawer から開くときは、先に Drawer を閉じる（例: `closeSidebarDrawer(); openModal('confirm-modal')`）。Drawer とモーダルは、どちらも Escape と `body` のスクロールを扱う。
> - 開いている間は、`<body>` のインラインの `style` で `overflow` を `hidden` にし、閉じるときに空へ戻す。`<body>` の `overflow` をインラインの `style` で指定している画面では、閉じたあとにその指定が消える。class か CSS で指定する。
> - 中身が画面より高いとき（横向きのスマートフォンや、拡大表示）は、Dialog の中をスクロールして、下のボタンまで届く。スクロールは、箱の上で行う（ホイールやスワイプ）。箱の外は Overlay で、スクロールせず、押すと閉じる。Tab で進んだときは、フォーカスのある要素までスクロールする。
> - 開閉のアニメーションは、この見本では省いている。
> - React や Vue へ写すときは、開閉の状態を 1 つ持ち、`hidden`・背面の `inert`・フォーカスの移動をそこから出す。`inert` は真偽の属性なので、閉じている間は属性ごと外す（`inert="false"` は効いたままになる）。
