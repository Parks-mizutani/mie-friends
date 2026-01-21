const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const QRCode = require('qrcode');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// 設定
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'mie2026';

// インメモリデータストア
let posts = [];
let pinnedPostIds = new Set();
let postIdCounter = 1;

// 静的ファイルの提供
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// QRコード生成API
app.get('/api/qrcode', async (req, res) => {
  const baseUrl = req.query.url || `${req.protocol}://${req.get('host')}`;
  try {
    const qrDataUrl = await QRCode.toDataURL(baseUrl, {
      width: 256,
      margin: 2,
      color: {
        dark: '#000000',
        light: '#ffffff'
      }
    });
    res.json({ qrcode: qrDataUrl, url: baseUrl });
  } catch (err) {
    res.status(500).json({ error: 'QRコード生成に失敗しました' });
  }
});

// 管理者認証チェック（簡易版）
function checkAdminAuth(req, res, next) {
  const password = req.query.password || req.headers['x-admin-password'];
  if (password === ADMIN_PASSWORD) {
    next();
  } else {
    res.status(401).json({ error: '認証が必要です' });
  }
}

// 管理者API: 投稿削除
app.delete('/api/posts/:id', checkAdminAuth, (req, res) => {
  const postId = parseInt(req.params.id);
  const index = posts.findIndex(p => p.id === postId);
  if (index !== -1) {
    posts.splice(index, 1);
    pinnedPostIds.delete(postId);
    io.emit('post_deleted', { id: postId });
    res.json({ success: true });
  } else {
    res.status(404).json({ error: '投稿が見つかりません' });
  }
});

// 管理者API: ピン留め切り替え
app.post('/api/posts/:id/pin', checkAdminAuth, (req, res) => {
  const postId = parseInt(req.params.id);
  const post = posts.find(p => p.id === postId);
  if (post) {
    if (pinnedPostIds.has(postId)) {
      pinnedPostIds.delete(postId);
      post.pinned = false;
    } else {
      pinnedPostIds.add(postId);
      post.pinned = true;
    }
    io.emit('post_updated', post);
    res.json({ success: true, pinned: post.pinned });
  } else {
    res.status(404).json({ error: '投稿が見つかりません' });
  }
});

// 管理者API: 全投稿削除
app.delete('/api/posts', checkAdminAuth, (req, res) => {
  posts = [];
  pinnedPostIds.clear();
  postIdCounter = 1;
  io.emit('all_posts_deleted');
  res.json({ success: true });
});

// Socket.io接続処理
io.on('connection', (socket) => {
  console.log('ユーザーが接続しました:', socket.id);

  // 接続時に全投稿を送信
  socket.emit('init_posts', posts);

  // 新規投稿
  socket.on('new_post', (data) => {
    // バリデーション
    const content = (data.content || '').trim();
    if (!content || content.length > 140) {
      socket.emit('error', { message: '投稿内容は1〜140文字で入力してください' });
      return;
    }

    const nickname = (data.nickname || '').trim() || '匿名';

    const post = {
      id: postIdCounter++,
      nickname: nickname.substring(0, 20), // ニックネームは20文字まで
      content: content,
      timestamp: new Date().toISOString(),
      pinned: false
    };

    posts.unshift(post); // 新しい投稿を先頭に追加

    // 投稿数が100を超えたら古いものを削除（メモリ管理）
    if (posts.length > 100) {
      const removed = posts.pop();
      pinnedPostIds.delete(removed.id);
    }

    // 全クライアントに配信
    io.emit('new_post', post);
    console.log('新規投稿:', post);
  });

  socket.on('disconnect', () => {
    console.log('ユーザーが切断しました:', socket.id);
  });
});

// サーバー起動
server.listen(PORT, () => {
  console.log(`========================================`);
  console.log(`  リアルタイム掲示板サーバー起動`);
  console.log(`========================================`);
  console.log(`  ポート: ${PORT}`);
  console.log(`  参加者URL: http://localhost:${PORT}`);
  console.log(`  表示用URL: http://localhost:${PORT}/display.html`);
  console.log(`  管理者URL: http://localhost:${PORT}/admin.html?password=${ADMIN_PASSWORD}`);
  console.log(`========================================`);
});
