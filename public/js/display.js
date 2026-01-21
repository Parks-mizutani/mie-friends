// Socket.io接続
const socket = io();

// DOM要素
const pinnedSection = document.getElementById('pinned-section');
const pinnedContainer = document.getElementById('pinned-container');
const postsContainer = document.getElementById('posts-container');
const postCount = document.getElementById('post-count');
const qrCode = document.getElementById('qr-code');
const connectionStatus = document.getElementById('connection-status');

// 投稿データ
let allPosts = [];
const MAX_DISPLAY_POSTS = 20; // 表示する最大投稿数

// QRコードを取得
async function loadQRCode() {
  try {
    const currentUrl = window.location.origin;
    const response = await fetch(`/api/qrcode?url=${encodeURIComponent(currentUrl)}`);
    const data = await response.json();
    if (data.qrcode) {
      qrCode.src = data.qrcode;
    }
  } catch (err) {
    console.error('QRコード取得エラー:', err);
  }
}

loadQRCode();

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

// 投稿要素を作成（表示用の大きめレイアウト）
function createDisplayPostElement(post, isPinned = false) {
  const article = document.createElement('article');
  article.className = 'display-post-item' + (isPinned ? ' pinned-highlight' : '');
  article.dataset.postId = post.id;

  article.innerHTML = `
    <div class="display-post-header">
      <span class="display-post-nickname">${escapeHtml(post.nickname)}</span>
      <span class="display-post-time">${formatTime(post.timestamp)}</span>
    </div>
    <p class="display-post-content">${escapeHtml(post.content)}</p>
  `;

  return article;
}

// 投稿一覧を描画
function renderPosts() {
  const pinnedPosts = allPosts.filter(p => p.pinned);
  const normalPosts = allPosts.filter(p => !p.pinned).slice(0, MAX_DISPLAY_POSTS);

  // ピン留めセクション
  if (pinnedPosts.length > 0) {
    pinnedSection.classList.remove('hidden');
    pinnedContainer.innerHTML = '';
    pinnedPosts.forEach(post => {
      pinnedContainer.appendChild(createDisplayPostElement(post, true));
    });
  } else {
    pinnedSection.classList.add('hidden');
    pinnedContainer.innerHTML = '';
  }

  // 通常投稿
  if (normalPosts.length === 0 && pinnedPosts.length === 0) {
    postsContainer.innerHTML = '<p class="no-posts">まだ投稿がありません<br>スマホからどんどん投稿してください！</p>';
  } else if (normalPosts.length === 0) {
    postsContainer.innerHTML = '';
  } else {
    postsContainer.innerHTML = '';
    normalPosts.forEach(post => {
      postsContainer.appendChild(createDisplayPostElement(post));
    });
  }

  // 投稿数更新
  postCount.textContent = `${allPosts.length}件`;
}

// Socket.ioイベントハンドラ
socket.on('init_posts', (posts) => {
  allPosts = posts;
  renderPosts();
});

socket.on('new_post', (post) => {
  allPosts.unshift(post);

  // 新着アニメーション付きで追加
  const pinnedPosts = allPosts.filter(p => p.pinned);
  const normalPosts = allPosts.filter(p => !p.pinned);

  if (post.pinned) {
    // ピン留め投稿
    pinnedSection.classList.remove('hidden');
    const postElement = createDisplayPostElement(post, true);
    postElement.classList.add('new-post-animation');
    pinnedContainer.insertBefore(postElement, pinnedContainer.firstChild);
  } else {
    // 通常投稿
    const noPostsMsg = postsContainer.querySelector('.no-posts');
    if (noPostsMsg) {
      noPostsMsg.remove();
    }

    const postElement = createDisplayPostElement(post);
    postElement.classList.add('new-post-animation');
    postsContainer.insertBefore(postElement, postsContainer.firstChild);

    // 最大数を超えた投稿を削除
    while (postsContainer.children.length > MAX_DISPLAY_POSTS) {
      postsContainer.lastChild.remove();
    }
  }

  postCount.textContent = `${allPosts.length}件`;
});

socket.on('post_deleted', ({ id }) => {
  allPosts = allPosts.filter(p => p.id !== id);

  // ピン留めコンテナから削除
  const pinnedElement = pinnedContainer.querySelector(`[data-post-id="${id}"]`);
  if (pinnedElement) {
    pinnedElement.classList.add('fade-out');
    setTimeout(() => {
      pinnedElement.remove();
      if (pinnedContainer.children.length === 0) {
        pinnedSection.classList.add('hidden');
      }
    }, 300);
  }

  // 通常投稿コンテナから削除
  const postElement = postsContainer.querySelector(`[data-post-id="${id}"]`);
  if (postElement) {
    postElement.classList.add('fade-out');
    setTimeout(() => {
      postElement.remove();
      if (postsContainer.children.length === 0 && pinnedContainer.children.length === 0) {
        postsContainer.innerHTML = '<p class="no-posts">まだ投稿がありません<br>スマホからどんどん投稿してください！</p>';
      }
    }, 300);
  }

  postCount.textContent = `${allPosts.length}件`;
});

socket.on('post_updated', (post) => {
  const index = allPosts.findIndex(p => p.id === post.id);
  if (index !== -1) {
    allPosts[index] = post;
    renderPosts();
  }
});

socket.on('all_posts_deleted', () => {
  allPosts = [];
  pinnedSection.classList.add('hidden');
  pinnedContainer.innerHTML = '';
  postsContainer.innerHTML = '<p class="no-posts">まだ投稿がありません<br>スマホからどんどん投稿してください！</p>';
  postCount.textContent = '0件';
});

// 接続状態の表示
socket.on('connect', () => {
  connectionStatus.textContent = '接続中';
  connectionStatus.className = 'connection-status connected';
});

socket.on('disconnect', () => {
  connectionStatus.textContent = '再接続中...';
  connectionStatus.className = 'connection-status disconnected';
});
