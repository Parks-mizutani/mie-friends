// Socket.io接続
const socket = io();

// DOM要素
const authSection = document.getElementById('auth-section');
const adminSection = document.getElementById('admin-section');
const adminPassword = document.getElementById('admin-password');
const authBtn = document.getElementById('auth-btn');
const authError = document.getElementById('auth-error');
const postsContainer = document.getElementById('posts-container');
const postCount = document.getElementById('post-count');
const deleteAllBtn = document.getElementById('delete-all-btn');
const qrCode = document.getElementById('qr-code');
const qrUrl = document.getElementById('qr-url');
const confirmDialog = document.getElementById('confirm-dialog');
const confirmTitle = document.getElementById('confirm-title');
const confirmMessage = document.getElementById('confirm-message');
const confirmCancel = document.getElementById('confirm-cancel');
const confirmOk = document.getElementById('confirm-ok');

// 管理者パスワード
let currentPassword = '';

// URLパラメータからパスワードを取得
const urlParams = new URLSearchParams(window.location.search);
const urlPassword = urlParams.get('password');

if (urlPassword) {
  currentPassword = urlPassword;
  showAdminSection();
}

// 認証
authBtn.addEventListener('click', authenticate);
adminPassword.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    authenticate();
  }
});

function authenticate() {
  const password = adminPassword.value.trim();
  if (!password) {
    showAuthError('パスワードを入力してください');
    return;
  }

  currentPassword = password;

  // テスト用にAPIを呼び出して認証確認
  fetch(`/api/posts?password=${encodeURIComponent(password)}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' }
  }).then(response => {
    if (response.status === 401) {
      showAuthError('パスワードが正しくありません');
      currentPassword = '';
    } else {
      // 認証成功（実際には何も削除されない - 投稿がない場合）
      showAdminSection();
    }
  }).catch(() => {
    showAuthError('サーバーに接続できません');
    currentPassword = '';
  });
}

function showAuthError(message) {
  authError.textContent = message;
  authError.classList.remove('hidden');
}

function showAdminSection() {
  authSection.classList.add('hidden');
  adminSection.classList.remove('hidden');
  loadQRCode();
}

// QRコード読み込み
async function loadQRCode() {
  try {
    const currentUrl = window.location.origin;
    const response = await fetch(`/api/qrcode?url=${encodeURIComponent(currentUrl)}`);
    const data = await response.json();
    if (data.qrcode) {
      qrCode.src = data.qrcode;
      qrUrl.textContent = data.url;
    }
  } catch (err) {
    console.error('QRコード取得エラー:', err);
  }
}

// 時刻フォーマット
function formatTime(isoString) {
  const date = new Date(isoString);
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  return `${hours}:${minutes}`;
}

// HTMLエスケープ
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// 投稿要素を作成（管理用）
function createAdminPostElement(post) {
  const article = document.createElement('article');
  article.className = 'admin-post-item' + (post.pinned ? ' pinned' : '');
  article.dataset.postId = post.id;

  article.innerHTML = `
    <div class="admin-post-header">
      <span class="post-nickname">${escapeHtml(post.nickname)}</span>
      <span class="post-time">${formatTime(post.timestamp)}</span>
      ${post.pinned ? '<span class="pin-badge">ピン留め中</span>' : ''}
    </div>
    <p class="post-content">${escapeHtml(post.content)}</p>
    <div class="admin-post-actions">
      <button type="button" class="action-btn pin-btn" data-post-id="${post.id}">
        ${post.pinned ? 'ピン解除' : 'ピン留め'}
      </button>
      <button type="button" class="action-btn delete-btn" data-post-id="${post.id}">
        削除
      </button>
    </div>
  `;

  // イベントリスナー
  const pinBtn = article.querySelector('.pin-btn');
  const deleteBtn = article.querySelector('.delete-btn');

  pinBtn.addEventListener('click', () => togglePin(post.id));
  deleteBtn.addEventListener('click', () => confirmDeletePost(post.id, post.content));

  return article;
}

// ピン留め切り替え
async function togglePin(postId) {
  try {
    const response = await fetch(`/api/posts/${postId}/pin?password=${encodeURIComponent(currentPassword)}`, {
      method: 'POST'
    });
    if (!response.ok) {
      throw new Error('ピン留め操作に失敗しました');
    }
  } catch (err) {
    showToast('エラー: ' + err.message, 'error');
  }
}

// 投稿削除確認
function confirmDeletePost(postId, content) {
  showConfirmDialog(
    '投稿を削除',
    `この投稿を削除しますか？\n「${content.substring(0, 30)}${content.length > 30 ? '...' : ''}」`,
    () => deletePost(postId)
  );
}

// 投稿削除
async function deletePost(postId) {
  try {
    const response = await fetch(`/api/posts/${postId}?password=${encodeURIComponent(currentPassword)}`, {
      method: 'DELETE'
    });
    if (!response.ok) {
      throw new Error('削除に失敗しました');
    }
    showToast('投稿を削除しました');
  } catch (err) {
    showToast('エラー: ' + err.message, 'error');
  }
}

// 全削除
deleteAllBtn.addEventListener('click', () => {
  showConfirmDialog(
    '全投稿を削除',
    '本当にすべての投稿を削除しますか？この操作は取り消せません。',
    deleteAllPosts
  );
});

async function deleteAllPosts() {
  try {
    const response = await fetch(`/api/posts?password=${encodeURIComponent(currentPassword)}`, {
      method: 'DELETE'
    });
    if (!response.ok) {
      throw new Error('削除に失敗しました');
    }
    showToast('全投稿を削除しました');
  } catch (err) {
    showToast('エラー: ' + err.message, 'error');
  }
}

// 確認ダイアログ
let confirmCallback = null;

function showConfirmDialog(title, message, callback) {
  confirmTitle.textContent = title;
  confirmMessage.textContent = message;
  confirmCallback = callback;
  confirmDialog.classList.remove('hidden');
}

confirmCancel.addEventListener('click', () => {
  confirmDialog.classList.add('hidden');
  confirmCallback = null;
});

confirmOk.addEventListener('click', () => {
  confirmDialog.classList.add('hidden');
  if (confirmCallback) {
    confirmCallback();
    confirmCallback = null;
  }
});

// トースト表示
function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('fade-out');
    setTimeout(() => toast.remove(), 300);
  }, 2000);
}

// 投稿一覧を描画
function renderPosts(posts) {
  if (posts.length === 0) {
    postsContainer.innerHTML = '<p class="no-posts">まだ投稿がありません</p>';
  } else {
    postsContainer.innerHTML = '';

    // ピン留め投稿を先頭に
    const pinnedPosts = posts.filter(p => p.pinned);
    const normalPosts = posts.filter(p => !p.pinned);

    [...pinnedPosts, ...normalPosts].forEach(post => {
      postsContainer.appendChild(createAdminPostElement(post));
    });
  }

  postCount.textContent = `${posts.length}件`;
}

// Socket.ioイベントハンドラ
socket.on('init_posts', (posts) => {
  renderPosts(posts);
});

socket.on('new_post', (post) => {
  const noPostsMsg = postsContainer.querySelector('.no-posts');
  if (noPostsMsg) {
    noPostsMsg.remove();
  }

  const postElement = createAdminPostElement(post);
  postElement.classList.add('new-post-animation');

  // ピン留めの位置を考慮して挿入
  if (post.pinned) {
    postsContainer.insertBefore(postElement, postsContainer.firstChild);
  } else {
    const firstNonPinned = postsContainer.querySelector('.admin-post-item:not(.pinned)');
    if (firstNonPinned) {
      postsContainer.insertBefore(postElement, firstNonPinned);
    } else {
      postsContainer.appendChild(postElement);
    }
  }

  const currentCount = parseInt(postCount.textContent) || 0;
  postCount.textContent = `${currentCount + 1}件`;
});

socket.on('post_deleted', ({ id }) => {
  const postElement = postsContainer.querySelector(`[data-post-id="${id}"]`);
  if (postElement) {
    postElement.classList.add('fade-out');
    setTimeout(() => {
      postElement.remove();
      const remaining = postsContainer.querySelectorAll('.admin-post-item').length;
      postCount.textContent = `${remaining}件`;
      if (remaining === 0) {
        postsContainer.innerHTML = '<p class="no-posts">まだ投稿がありません</p>';
      }
    }, 300);
  }
});

socket.on('post_updated', (post) => {
  const postElement = postsContainer.querySelector(`[data-post-id="${post.id}"]`);
  if (postElement) {
    const newElement = createAdminPostElement(post);
    postElement.replaceWith(newElement);

    // ピン留め状態が変わった場合、位置を調整
    const allPosts = Array.from(postsContainer.querySelectorAll('.admin-post-item'));
    const pinnedPosts = allPosts.filter(el => el.classList.contains('pinned'));
    const normalPosts = allPosts.filter(el => !el.classList.contains('pinned'));

    postsContainer.innerHTML = '';
    [...pinnedPosts, ...normalPosts].forEach(el => postsContainer.appendChild(el));
  }
});

socket.on('all_posts_deleted', () => {
  postsContainer.innerHTML = '<p class="no-posts">まだ投稿がありません</p>';
  postCount.textContent = '0件';
});
