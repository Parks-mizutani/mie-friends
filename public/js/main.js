// Socket.io接続
const socket = io();

// DOM要素
const nicknameInput = document.getElementById('nickname');
const contentInput = document.getElementById('content');
const submitBtn = document.getElementById('submit-btn');
const postsContainer = document.getElementById('posts-container');
const charCount = document.getElementById('char-count');

// ニックネームをローカルストレージから復元
const savedNickname = localStorage.getItem('bulletin_nickname');
if (savedNickname) {
  nicknameInput.value = savedNickname;
}

// 文字カウンター更新
contentInput.addEventListener('input', () => {
  const length = contentInput.value.length;
  charCount.textContent = length;
  if (length > 140) {
    charCount.parentElement.classList.add('over-limit');
  } else {
    charCount.parentElement.classList.remove('over-limit');
  }
});

// 投稿送信
submitBtn.addEventListener('click', submitPost);
contentInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    submitPost();
  }
});

function submitPost() {
  const content = contentInput.value.trim();
  const nickname = nicknameInput.value.trim();

  if (!content) {
    showError('投稿内容を入力してください');
    return;
  }

  if (content.length > 140) {
    showError('投稿は140文字以内で入力してください');
    return;
  }

  // ニックネームを保存
  if (nickname) {
    localStorage.setItem('bulletin_nickname', nickname);
  }

  // 送信
  socket.emit('new_post', { nickname, content });

  // フォームをクリア
  contentInput.value = '';
  charCount.textContent = '0';

  // ボタンを一時的に無効化（連続投稿防止）
  submitBtn.disabled = true;
  submitBtn.textContent = '送信中...';
  setTimeout(() => {
    submitBtn.disabled = false;
    submitBtn.textContent = '投稿する';
  }, 1000);
}

// エラー表示
function showError(message) {
  const errorDiv = document.createElement('div');
  errorDiv.className = 'error-toast';
  errorDiv.textContent = message;
  document.body.appendChild(errorDiv);
  setTimeout(() => {
    errorDiv.classList.add('fade-out');
    setTimeout(() => errorDiv.remove(), 300);
  }, 2000);
}

// 時刻フォーマット
function formatTime(isoString) {
  const date = new Date(isoString);
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  return `${hours}:${minutes}`;
}

// 投稿要素を作成
function createPostElement(post) {
  const article = document.createElement('article');
  article.className = 'post-item' + (post.pinned ? ' pinned' : '');
  article.dataset.postId = post.id;

  article.innerHTML = `
    <div class="post-header">
      <span class="post-nickname">${escapeHtml(post.nickname)}</span>
      <span class="post-time">${formatTime(post.timestamp)}</span>
      ${post.pinned ? '<span class="pin-badge">ピン留め</span>' : ''}
    </div>
    <p class="post-content">${escapeHtml(post.content)}</p>
  `;

  return article;
}

// HTMLエスケープ
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// 投稿一覧を描画
function renderPosts(posts) {
  if (posts.length === 0) {
    postsContainer.innerHTML = '<p class="no-posts">まだ投稿がありません</p>';
    return;
  }

  postsContainer.innerHTML = '';

  // ピン留め投稿を先頭に
  const pinnedPosts = posts.filter(p => p.pinned);
  const normalPosts = posts.filter(p => !p.pinned);

  [...pinnedPosts, ...normalPosts].forEach(post => {
    postsContainer.appendChild(createPostElement(post));
  });
}

// Socket.ioイベントハンドラ
socket.on('init_posts', (posts) => {
  renderPosts(posts);
});

socket.on('new_post', (post) => {
  // 「まだ投稿がありません」を削除
  const noPostsMsg = postsContainer.querySelector('.no-posts');
  if (noPostsMsg) {
    noPostsMsg.remove();
  }

  const postElement = createPostElement(post);
  postElement.classList.add('new-post-animation');

  // ピン留めの位置を考慮して挿入
  if (post.pinned) {
    postsContainer.insertBefore(postElement, postsContainer.firstChild);
  } else {
    const firstNonPinned = postsContainer.querySelector('.post-item:not(.pinned)');
    if (firstNonPinned) {
      postsContainer.insertBefore(postElement, firstNonPinned);
    } else {
      postsContainer.appendChild(postElement);
    }
  }
});

socket.on('post_deleted', ({ id }) => {
  const postElement = postsContainer.querySelector(`[data-post-id="${id}"]`);
  if (postElement) {
    postElement.classList.add('fade-out');
    setTimeout(() => {
      postElement.remove();
      if (postsContainer.children.length === 0) {
        postsContainer.innerHTML = '<p class="no-posts">まだ投稿がありません</p>';
      }
    }, 300);
  }
});

socket.on('post_updated', (post) => {
  const postElement = postsContainer.querySelector(`[data-post-id="${post.id}"]`);
  if (postElement) {
    const newElement = createPostElement(post);
    postElement.replaceWith(newElement);

    // ピン留め状態が変わった場合、位置を調整
    const allPosts = Array.from(postsContainer.querySelectorAll('.post-item'));
    const pinnedPosts = allPosts.filter(el => el.classList.contains('pinned'));
    const normalPosts = allPosts.filter(el => !el.classList.contains('pinned'));

    postsContainer.innerHTML = '';
    [...pinnedPosts, ...normalPosts].forEach(el => postsContainer.appendChild(el));
  }
});

socket.on('all_posts_deleted', () => {
  postsContainer.innerHTML = '<p class="no-posts">まだ投稿がありません</p>';
});

socket.on('error', ({ message }) => {
  showError(message);
});

// 接続状態の表示
socket.on('connect', () => {
  console.log('サーバーに接続しました');
});

socket.on('disconnect', () => {
  console.log('サーバーとの接続が切れました');
  showError('接続が切れました。再接続中...');
});
