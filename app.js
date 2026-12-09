/* 元宁学习力｜英语 · 第二轮可点击原型（隔离演示，非现网）
   合规演示素材 only；不含正式教学版权图。 */
(function () {
  'use strict';

  var STEPS = ['听', '读', '选', '看', '动', '写'];
  var RATE_LABELS = { again: '没想起来', hard: '有点难', good: '想起来了', easy: '很轻松' };

  var DATA = {
    student: '小安',
    streak: 5,
    entitlement: '体验中',
    today: { challenge: 'P03', progress: 40, dueReview: 3, teacherTask: null },
    stages: [
      {
        id: 'boot',
        title: '启动信任 · 前 10 关',
        goal: '建立学习动力与方法信任',
        nodes: [
          { id: 'P01', title: '见面与约定', status: 'done', kind: 'main' },
          { id: 'P02', title: '听音小游戏', status: 'done', kind: 'main' },
          { id: 'P03', title: '首个单词样板', status: 'current', kind: 'main' },
          { id: 'P04', title: '看图说一说', status: 'todo', kind: 'main' },
          { id: 'P05', title: '小小成功', status: 'todo', kind: 'main', entitlement: '体验可学' }
        ]
      },
      {
        id: 'grow',
        title: '正式成长 · 演示片段',
        goal: '阶段目标：稳定完成微型闭环',
        nodes: [
          { id: 'F001', title: '主线节点示例', status: 'locked', kind: 'main', entitlement: '开通后可学' },
          { id: 'F002', title: '隔次复习并行', status: 'locked', kind: 'review', entitlement: '开通后可学' }
        ]
      }
    ],
    word: {
      en: 'mouse', zh: '老鼠',
      ipa: '/maʊs/',
      soundHint: '老鼠被猫咬死了',
      soundAssoc: 'mousy 的联想句：小老鼠悄悄走过',
      img: 'assets/demo_mnemonic.svg',
      letters: ['m', 'o', 'u', 's', 'e'],
      choices: ['老鼠', '房子', '汤', '月亮'],
      answer: 0
    },
    reviewSeed: [
      { id: 'r1', en: 'soup', zh: '汤', tag: 'due' },
      { id: 'r2', en: 'house', zh: '房子', tag: 'due' },
      { id: 'r3', en: 'mouse', zh: '老鼠', tag: 'wrong' },
      { id: 'r4', en: 'cheese', zh: '芝士', tag: 'notebook' }
    ],
    growth: {
      streak: 5,
      learnedDays: 12,
      mainProgress: 3,
      mainTotal: 110,
      wordsTouched: 18,
      reviewsDone: 27,
      spacedHits: { correct: 4, total: 6 },
      calendar: [0,1,1,0,1,1,1,1,1,0,1,1,1,1,1],
      wins: ['连续学习 5 天', '完成启动关 P01–P02', '隔次检测 4/6 记住']
    },
    packs: {
      recent: [{ id: 'pep-3a-u1', title: '人教版三年级上 · Unit 1', count: 12 }],
      mine: [{ id: 'pep-3a-u1', title: '人教版三年级上 · Unit 1', count: 12 }],
      trees: [
        {
          id: 'school',
          type: '校内同步教材',
          // 出版社 → 学段/年级 → 册次 → 单元
          children: [
            { id: 'pep', title: '人教版', children: [
              { id: 'g3', title: '三年级', children: [
                { id: 'pep-3a', title: '上册', children: [
                  { id: 'pep-3a-u1', title: 'Unit 1 Hello', count: 12, open: true },
                  { id: 'pep-3a-u2', title: 'Unit 2 Colours', count: 10, open: false }
                ]}
              ]}
            ]}
          ]
        },
        {
          id: 'original',
          type: '原版英语教材',
          // 系列 → 级别 → 单元（不同层级）
          children: [
            { id: 'oxford', title: 'Oxford Phonics', children: [
              { id: 'ox-l1', title: 'Level 1', children: [
                { id: 'ox-l1-1', title: 'Lesson 1 Short a', count: 8, open: true },
                { id: 'ox-l1-2', title: 'Lesson 2 Short e', count: 8, open: false }
              ]}
            ]}
          ]
        },
        {
          id: 'special',
          type: '专项词包',
          children: [
            { id: 'theme-food', title: '主题 · 食物', count: 20, open: true },
            { id: 'exam-primary', title: '小学高频', count: 50, open: false }
          ]
        }
      ]
    }
  };

  var state = {
    view: 'home',
    studyStep: 0,
    studyDone: false,
    choice: null,
    revealExplain: false,
    media: { t: 0, playing: false, duration: 4 },
    drag: {},
    reviewMode: null, // due | wrong | notebook | free | session | done
    queue: [],
    queueIndex: 0,
    revealed: false,
    undoStack: [],
    counts: { left: 0, rated: 0 },
    packTab: 'recent',
    growthDetail: false,
    modal: null,
    toastUndo: null
  };

  var app = document.getElementById('app');
  var toastEl = document.getElementById('toast');
  var toastTimer;
  var mediaTimer = null;
  var activeAudio = null;
  var swipe = { on: false, x0: 0, y0: 0, dx: 0, dy: 0, edge: false };

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1800);
  }

  function stopAudio() {
    if (activeAudio) {
      try { activeAudio.pause(); } catch (e) {}
      activeAudio = null;
    }
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  }

  function speak(text, lang) {
    stopAudio();
    if (!window.speechSynthesis) { toast('本机不支持语音合成'); return; }
    var u = new SpeechSynthesisUtterance(text);
    u.lang = lang || 'en-US';
    activeAudio = { pause: function () { window.speechSynthesis.cancel(); } };
    window.speechSynthesis.speak(u);
  }

  function parseHash() {
    var h = (location.hash || '#/home').replace(/^#/, '');
    var parts = h.split('?');
    var path = parts[0] || '/home';
    var q = new URLSearchParams(parts[1] || '');
    var seg = path.replace(/^\//, '').split('/');
    var prevView = state.view;
    state.view = seg[0] || 'home';
    if (state.view === 'study') {
      if (prevView !== 'study') {
        state.studyStep = 0;
        state.studyDone = false;
        state.choice = null;
        state.revealExplain = false;
        state.media = { t: 0, playing: false, duration: 4 };
      }
      if (seg[1] === 'resume') { state.studyStep = 2; state.studyDone = false; }
      if (q.get('step') != null) {
        var s = STEPS.indexOf(q.get('step'));
        if (s < 0) s = parseInt(q.get('step'), 10);
        if (!isNaN(s) && s >= 0 && s <= 5) {
          state.studyStep = s;
          state.studyDone = false;
        }
      }
      // done 参数进入完成反馈；step 参数优先回到对应学习步
      if (q.get('done') === '1' || q.get('mode') === 'done') state.studyDone = true;
    }
    if (state.view === 'review') {
      var m = q.get('mode');
      if (m) state.reviewMode = m;
    }
  }

  function go(path) {
    if (location.hash === '#' + path) render();
    else location.hash = path;
  }

  function navActive(name) {
    var map = { home: 'home', quest: 'quest', course: 'course', packs: 'packs', review: 'review', growth: 'growth', profile: 'profile', study: 'quest' };
    return map[state.view] === name ? ' active' : '';
  }

  function shell(inner, opts) {
    opts = opts || {};
    var hideChrome = opts.hideChrome;
    var top = hideChrome ? '' : (
      '<header class="topbar"><div class="topbar-inner">' +
      '<a class="brand" href="#/home"><span class="brand-mark">元</span><span>元宁学习力</span><span class="brand-tag">英语</span></a>' +
      '<nav class="nav" aria-label="一级导航">' +
      '<a href="#/home" class="' + navActive('home') + '">首页</a>' +
      '<a href="#/quest" class="' + navActive('quest') + '">闯关</a>' +
      '<a href="#/course" class="' + navActive('course') + '">课程</a>' +
      '<a href="#/packs" class="' + navActive('packs') + '">词库</a>' +
      '<a href="#/review" class="' + navActive('review') + '">复习</a>' +
      '<a href="#/growth" class="' + navActive('growth') + '">成长</a>' +
      '</nav>' +
      '<div class="top-actions">' +
      '<a class="streak-pill' + navActive('growth') + '" href="#/growth" title="成长"><span class="flame">✦</span>连续 ' + DATA.streak + ' 天</a>' +
      '<a class="avatar-btn' + navActive('profile') + '" href="#/profile" aria-label="个人中心">安</a>' +
      '</div></div></header>' +
      '<nav class="bottom-nav" aria-label="手机导航">' +
      '<a href="#/home" class="' + navActive('home') + '"><span class="ico">⌂</span>首页</a>' +
      '<a href="#/quest" class="' + navActive('quest') + '"><span class="ico">⚑</span>闯关</a>' +
      '<a href="#/course" class="' + navActive('course') + '"><span class="ico">▤</span>课程</a>' +
      '<a href="#/packs" class="' + navActive('packs') + '"><span class="ico">▣</span>词库</a>' +
      '<a href="#/review" class="' + navActive('review') + '"><span class="ico">↻</span>复习</a>' +
      '</nav>'
    );
    return top + '<main class="page' + (opts.wide ? ' wide' : '') + '">' + inner + '</main>' +
      (state.toastUndo ? '<div class="toast-undo show" id="toastUndo"><span>已评价</span><button type="button" data-act="undo-now">撤销</button></div>' : '') +
      (state.modal ? renderModal() : '');
  }

  function renderModal() {
    return '<div class="modal-backdrop" data-act="close-modal"><div class="modal" onclick="event.stopPropagation()">' +
      '<h2>联系老师开通</h2><p class="muted">演示权益提示。正式开通由老师确认，不在本原型支付。</p>' +
      '<button class="btn btn-primary btn-block" data-act="close-modal">知道了</button></div></div>';
  }

  function viewHome() {
    var t = DATA.today;
    return '<div class="card hero">' +
      '<div class="chip">' + DATA.entitlement + '</div>' +
      '<h1>你好，' + DATA.student + '</h1>' +
      '<p class="lead">今天先完成一件事就很好。</p>' +
      '<button class="btn btn-primary btn-lg btn-block" data-go="/study">开始今日挑战 · ' + t.challenge + '</button>' +
      '<div class="progress" style="margin-top:12px"><i style="width:' + t.progress + '%"></i></div>' +
      '<p class="meta" style="margin:8px 0 0">主线进度演示 ' + t.progress + '%</p></div>' +
      '<div class="card">' +
      '<button class="list-row" data-go="/study/resume"><div class="main"><div class="title">继续学 mouse</div><div class="meta">上次到「选」</div></div><span>继续</span></button>' +
      '<button class="list-row" data-go="/review?mode=due"><div class="main"><div class="title">今日待复习</div><div class="meta">' + t.dueReview + ' 个词</div></div><span>去复习</span></button>' +
      '<button class="list-row" data-go="/quest"><div class="main"><div class="title">闯关地图</div><div class="meta">当前 ' + t.challenge + '</div></div><span>查看</span></button>' +
      '</div>';
  }

  function layoutPath(nodes) {
    // 动态生成左右迂回位置，不写死 110 关
    return nodes.map(function (n, i) {
      return Object.assign({}, n, { side: i % 2 === 0 ? 'left' : 'right', idx: i });
    });
  }

  function viewQuest() {
    var html = '<h1>闯关</h1><p class="lead">连续迂回路径。前 10 关启动信任；不按周锁课。隔次复习是并行任务。</p>';
    DATA.stages.forEach(function (st) {
      var nodes = layoutPath(st.nodes);
      html += '<section class="quest-stage card"><div class="stage-head"><div><h2>' + st.title + '</h2><p class="meta">' + st.goal + '</p></div></div>';
      html += '<div class="path-board"><svg class="path-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">';
      for (var i = 0; i < nodes.length - 1; i++) {
        var x1 = nodes[i].side === 'left' ? 28 : 72;
        var x2 = nodes[i + 1].side === 'left' ? 28 : 72;
        var y1 = ((i + 0.5) / nodes.length) * 100;
        var y2 = ((i + 1.5) / nodes.length) * 100;
        html += '<path d="M' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + ((y1 + y2) / 2) + ', ' + x2 + ' ' + ((y1 + y2) / 2) + ', ' + x2 + ' ' + y2 + '" fill="none" stroke="#C9D7CE" stroke-width="1.2" stroke-linecap="round"/>';
      }
      html += '</svg><div class="path-nodes">';
      nodes.forEach(function (n) {
        var cls = 'node-btn ' + n.status;
        var sub = n.status === 'current' ? '当前关 · 点开学' : n.status === 'done' ? '已完成' : n.status === 'todo' ? '待学习' : (n.entitlement || '待解锁');
        var act = n.status === 'locked' ? 'data-act="locked"' : (n.kind === 'review' ? 'data-go="/review?mode=due"' : 'data-go="/study"');
        html += '<div class="path-node ' + n.side + '"><button class="' + cls + '" ' + act + '>' +
          '<span class="dot">' + (n.status === 'done' ? '✓' : n.id.replace(/\D/g, '').slice(-2) || '·') + '</span>' +
          '<div class="title">' + n.id + ' · ' + n.title + '</div><div class="sub">' + sub + (n.kind === 'review' ? ' · 并行复习' : ' · 主线闭环') + '</div></button></div>';
      });
      html += '</div></div></section>';
    });
    html += '<p class="muted">主线节点 = 微型教学闭环；单词专项六步在节点内进入，不另套一层关卡迷路。</p>';
    return html;
  }

  function viewCourse() {
    return '<h1>课程</h1><div class="card"><p>主线成长路线与专项课分离。</p>' +
      '<button class="list-row" data-go="/quest"><div class="main"><div class="title">主线闯关</div><div class="meta">P01–P10 启动 · 后续正式关</div></div><span>进入</span></button>' +
      '<button class="list-row" data-go="/study"><div class="main"><div class="title">单词专项样板</div><div class="meta">听读选看动写 · 独立流程</div></div><span>进入</span></button>' +
      '<button class="list-row" data-act="locked"><div class="main"><div class="title">未开通专项</div><div class="meta">联系老师开通</div></div><span>锁定</span></button></div>';
  }

  function renderTree(nodes, depth) {
    depth = depth || 0;
    return (nodes || []).map(function (n) {
      if (n.children) {
        return '<details ' + (depth < 1 ? 'open' : '') + '><summary>' + n.title + '</summary>' + renderTree(n.children, depth + 1) + '</details>';
      }
      return '<button class="list-row" data-act="' + (n.open ? 'pack-open' : 'locked') + '" data-id="' + n.id + '">' +
        '<div class="main"><div class="title">' + n.title + '</div><div class="meta">' + (n.count || 0) + ' 词 · ' + (n.open ? '可学' : '未开通') + '</div></div><span>' + (n.open ? '学' : '锁') + '</span></button>';
    }).join('');
  }

  function viewPacks() {
    var tab = state.packTab;
    var body = '';
    if (tab === 'recent') body = DATA.packs.recent.map(function (p) {
      return '<button class="list-row" data-act="pack-open" data-id="' + p.id + '"><div class="main"><div class="title">' + p.title + '</div><div class="meta">最近学习 · ' + p.count + ' 词</div></div><span>继续</span></button>';
    }).join('') || '<div class="empty">还没有最近学习</div>';
    if (tab === 'mine') body = DATA.packs.mine.map(function (p) {
      return '<button class="list-row" data-act="pack-open" data-id="' + p.id + '"><div class="main"><div class="title">' + p.title + '</div><div class="meta">我的词库 · ' + p.count + ' 词</div></div><span>打开</span></button>';
    }).join('');
    if (tab === 'discover') {
      body = DATA.packs.trees.map(function (t) {
        return '<div class="card" style="margin-top:10px"><div class="chip">' + t.type + '</div><div class="tree" style="margin-top:8px">' + renderTree(t.children) + '</div></div>';
      }).join('');
    }
    return '<h1>词库</h1><p class="lead">统一配置化层级。校内教材与原版教材目录深度不同，页面结构不重做。</p>' +
      '<div class="tabs">' +
      '<button type="button" class="' + (tab === 'recent' ? 'on' : '') + '" data-act="pack-tab" data-tab="recent">最近学习</button>' +
      '<button type="button" class="' + (tab === 'mine' ? 'on' : '') + '" data-act="pack-tab" data-tab="mine">我的词库</button>' +
      '<button type="button" class="' + (tab === 'discover' ? 'on' : '') + '" data-act="pack-tab" data-tab="discover">发现词库</button>' +
      '</div><div class="card">' + body + '</div>';
  }

  function ensureQueue(mode) {
    if (state.reviewMode === mode && state.queue.length) return;
    var seed = DATA.reviewSeed.filter(function (w) {
      if (mode === 'due') return w.tag === 'due' || w.tag === 'wrong';
      if (mode === 'wrong') return w.tag === 'wrong';
      if (mode === 'notebook') return w.tag === 'notebook';
      return true;
    }).map(function (w) { return Object.assign({}, w); });
    state.queue = seed;
    state.queueIndex = 0;
    state.revealed = false;
    state.counts = { left: seed.length, rated: 0 };
    state.reviewMode = mode;
  }

  function snapshotReview() {
    return {
      queue: state.queue.map(function (w) { return Object.assign({}, w); }),
      queueIndex: state.queueIndex,
      revealed: state.revealed,
      counts: Object.assign({}, state.counts),
      reviewMode: state.reviewMode
    };
  }

  function restoreReview(snap) {
    state.queue = snap.queue.map(function (w) { return Object.assign({}, w); });
    state.queueIndex = snap.queueIndex;
    state.revealed = snap.revealed;
    state.counts = Object.assign({}, snap.counts);
    state.reviewMode = snap.reviewMode;
  }

  function rateCard(rating) {
    if (!state.revealed) return;
    var snap = snapshotReview();
    state.undoStack.push({ snap: snap, rating: rating, card: Object.assign({}, state.queue[state.queueIndex]) });
    if (state.undoStack.length > 20) state.undoStack.shift();
    state.counts.rated += 1;
    state.counts.left = Math.max(0, state.counts.left - 1);
    state.queueIndex += 1;
    state.revealed = false;
    state.toastUndo = { rating: rating };
    clearTimeout(state._undoTimer);
    state._undoTimer = setTimeout(function () { state.toastUndo = null; render(); }, 4000);
    if (state.queueIndex >= state.queue.length) state.reviewMode = 'done';
    render();
  }

  function undoRate() {
    var last = state.undoStack.pop();
    if (!last) { toast('没有可撤销的操作'); return; }
    restoreReview(last.snap);
    state.toastUndo = null;
    toast('已撤销「' + (RATE_LABELS[last.rating] || last.rating) + '」');
    render();
  }

  function viewReview() {
    var mode = state.reviewMode;
    if (!mode || mode === 'home') {
      var due = DATA.reviewSeed.filter(function (w) { return w.tag === 'due' || w.tag === 'wrong'; }).length;
      var wrong = DATA.reviewSeed.filter(function (w) { return w.tag === 'wrong'; }).length;
      var note = DATA.reviewSeed.filter(function (w) { return w.tag === 'notebook'; }).length;
      return '<div class="review-home"><h1>复习</h1><p class="lead">先独立回忆，再翻面核对，最后评价。评价档位与间隔算法待 EDU 对齐（原型仅演示交互）。</p>' +
        '<div class="stat-row" style="margin:12px 0">' +
        '<div class="stat"><b>' + due + '</b>今日待复习</div>' +
        '<div class="stat"><b>' + wrong + '</b>错词强化</div>' +
        '<div class="stat"><b>' + note + '</b>生词本</div></div>' +
        '<div class="card">' +
        '<button class="btn btn-primary btn-lg btn-block" data-go="/review?mode=due">开始今日复习</button>' +
        '<div class="grid-2" style="margin-top:10px">' +
        '<button class="btn btn-soft" data-go="/review?mode=wrong">错词强化</button>' +
        '<button class="btn btn-soft" data-go="/review?mode=notebook">生词本</button></div>' +
        '<button class="btn btn-ghost btn-block" style="margin-top:10px" data-go="/review?mode=free">自主复习</button>' +
        '</div></div>';
    }
    if (mode === 'done') {
      return '<div class="card hero"><h1>本轮复习完成</h1><p>已评价 ' + state.counts.rated + ' 张。自评 ≠ 掌握；隔次检测见成长页。</p>' +
        '<button class="btn btn-primary btn-block" data-go="/review">回复习首页</button>' +
        '<button class="btn btn-ghost btn-block" style="margin-top:8px" data-act="undo-now">撤销上一张</button></div>';
    }
    ensureQueue(mode);
    if (!state.queue.length) return '<div class="empty card">这个队列暂时没有词。<br><button class="btn btn-soft" data-go="/review">返回</button></div>';
    var card = state.queue[state.queueIndex];
    var remain = state.queue.length - state.queueIndex;
    return '<div class="undo-bar"><button class="btn btn-ghost" data-go="/review">退出</button>' +
      '<span class="meta">剩余 ' + remain + ' · 已评 ' + state.counts.rated + '</span>' +
      '<button class="btn btn-soft" data-act="undo-now">撤销</button></div>' +
      '<div class="flash-wrap" id="flashWrap">' +
      '<div class="swipe-hint' + (state.revealed ? '' : '') + '" id="swipeHint"><span class="left">没想起来</span><span class="right">想起来了</span></div>' +
      '<div class="flash-card" id="flashCard">' +
      '<div class="flash-word">' + card.en + '</div>' +
      '<div class="flash-hint">' + (state.revealed ? '对照答案' : '先自己想，再翻面') + '</div>' +
      (state.revealed ? ('<div class="flash-answer">' + card.zh + '</div><p class="muted">演示助记图仅在讲解场景出现；回忆面不展示文字图。</p>') : '') +
      '</div></div>' +
      (!state.revealed
        ? '<button class="btn btn-primary btn-lg btn-block" style="margin-top:14px" data-act="flip">显示答案</button>'
        : ('<div class="rate-row">' +
           '<button class="btn btn-lg" style="background:#FDECEC;color:var(--danger)" data-act="rate" data-rate="again">没想起来</button>' +
           '<button class="btn btn-lg" style="background:#EAF7EF;color:var(--ok)" data-act="rate" data-rate="good">想起来了</button>' +
           '<div class="more">' +
           '<button class="btn btn-ghost" data-act="rate" data-rate="hard">有点难</button>' +
           '<button class="btn btn-ghost" data-act="rate" data-rate="easy">很轻松</button>' +
           '</div></div><p class="muted" style="margin-top:8px">大按钮是主操作；翻面后可左右滑评价。未达阈值会回弹。</p>'));
  }

  function viewGrowth() {
    var g = DATA.growth;
    var pct = Math.round(g.mainProgress / g.mainTotal * 100);
    var evid = g.spacedHits.total ? Math.round(g.spacedHits.correct / g.spacedHits.total * 100) : 0;
    var cal = g.calendar.map(function (v, i) {
      return '<div class="d' + (v ? ' on' : '') + (i === g.calendar.length - 1 ? ' today' : '') + '">' + (i + 1) + '</div>';
    }).join('');
    return '<h1>成长</h1><div class="card hero"><div class="chip">连续学习 ' + g.streak + ' 天</div>' +
      '<p class="lead">坚持了多久、学了多少、接下来做什么。</p>' +
      '<div class="grid-2"><div class="stat"><b>' + g.learnedDays + '</b>累计有效学习日</div>' +
      '<div class="stat"><b>' + g.mainProgress + '/' + g.mainTotal + '</b>主线节点</div></div>' +
      '<div class="progress" style="margin-top:12px"><i style="width:' + pct + '%"></i></div></div>' +
      '<div class="card"><h2>本月学习日历</h2><div class="cal">' + cal + '</div></div>' +
      '<div class="split two">' +
      '<div class="card"><h2>参与量</h2><p class="meta">学词接触 ' + g.wordsTouched + ' · 复习轮次 ' + g.reviewsDone + '</p><p class="muted">参与量 ≠ 掌握。</p></div>' +
      '<div class="card"><h2>能力证据</h2><p class="meta">隔次检测 ' + g.spacedHits.correct + '/' + g.spacedHits.total + '（' + evid + '%）</p><p class="muted">分母与时间条件来自演示调度，非正式算法。</p></div>' +
      '</div>' +
      '<div class="card"><h2>个人成功记录</h2>' + g.wins.map(function (w) { return '<div class="list-row"><div class="title">' + w + '</div></div>'; }).join('') + '</div>' +
      '<button class="btn btn-ghost btn-block" data-act="toggle-growth-detail">' + (state.growthDetail ? '收起详细统计' : '查看详细统计') + '</button>' +
      (state.growthDetail ? '<div class="card"><p class="muted">详细统计次级区域：不把自评次数写成掌握证明。</p></div>' : '');
  }

  function viewProfile() {
    return '<h1>个人中心</h1><div class="card"><p><b>' + DATA.student + '</b> · 演示账号</p><p class="meta">权益：' + DATA.entitlement + '</p>' +
      '<button class="btn btn-soft btn-block" data-act="locked">联系老师</button>' +
      '<a class="btn btn-ghost btn-block" style="margin-top:8px" href="#/login">切换登录页</a></div>';
  }

  function viewLogin() {
    return shell('<div class="card" style="max-width:420px;margin:40px auto"><h1>登录</h1><p class="muted">演示页。正式账号体系统一。</p>' +
      '<button class="btn btn-primary btn-block" data-go="/home">进入演示</button></div>', { hideChrome: true });
  }

  function studyBody() {
    if (state.studyDone) {
      return '<div class="card hero"><h1>第 3 关学完了</h1><p>已自动记录进度（演示）。完成 ≠ 掌握。</p>' +
        '<button class="btn btn-primary btn-block" data-go="/quest">回到闯关</button>' +
        '<button class="btn btn-soft btn-block" style="margin-top:8px" data-go="/review?mode=due">去做隔次复习</button></div>';
    }
    var w = DATA.word;
    var step = state.studyStep;
    var steppers = STEPS.map(function (s, i) {
      return '<span class="' + (i === step ? 'on' : (i < step ? 'done' : '')) + '">' + s + '</span>';
    }).join('');
    var body = '';
    if (step === 0) {
      body = '<p class="lead">标准发音为主；发音提示与发音联想分开。</p>' +
        '<button class="btn btn-primary btn-block" data-act="audio" data-kind="en">播放标准发音 · ' + w.en + '</button>' +
        '<button class="btn btn-soft btn-block" style="margin-top:8px" data-act="audio" data-kind="hint">发音提示（中文）· ' + w.soundHint + '</button>' +
        '<button class="btn btn-ghost btn-block" style="margin-top:8px" data-act="audio" data-kind="assoc">发音联想（中文）· 另句</button>' +
        '<p class="muted">不同音频互斥，不会叠音。</p>';
    } else if (step === 1) {
      body = '<div class="pure-prompt">' + w.en + '</div><p class="muted" style="text-align:center">读一读 · ' + w.ipa + '</p>' +
        '<button class="btn btn-soft btn-block" data-act="audio" data-kind="en">再听标准音</button>';
    } else if (step === 2) {
      body = '<div class="pure-prompt" style="font-size:28px">选一选：' + w.en + ' 是？</div><div class="choice-grid">' +
        w.choices.map(function (c, i) {
          var cls = 'choice';
          if (state.choice != null) {
            if (i === w.answer) cls += ' ok';
            else if (i === state.choice) cls += ' bad';
          }
          return '<button class="' + cls + '" data-act="choose" data-i="' + i + '">' + c + '</button>';
        }).join('') + '</div>';
    } else if (step === 3) {
      if (!state.revealExplain) {
        body = '<div class="pure-prompt">?</div><p class="muted">纯图/回忆测试：先不展示文字助记图，避免提前泄露。</p>' +
          '<button class="btn btn-primary btn-block" data-act="reveal-explain">查看文字助记讲解</button>';
      } else {
        body = '<figure class="mnemonic-fig"><img src="' + w.img + '" alt="合规演示助记图" width="1200" height="900"></figure>' +
          '<p class="muted">讲解面才展示文字助记图。本图为合规演示占位，非正式版权教材图。</p>';
      }
    } else if (step === 4) {
      var t = state.media.t;
      var dur = state.media.duration;
      var p = Math.min(1, t / dur);
      body = '<div class="media-box"><div class="anim-stage" id="animStage">' +
        '<svg class="layer" viewBox="0 0 360 220" id="animSvg">' +
        '<rect width="360" height="220" fill="#F7F6F0"/>' +
        '<g id="door" transform="translate(' + (40 + p * 10) + ' 40)"><rect width="36" height="100" rx="6" fill="#254B91"/><rect x="44" width="36" height="100" rx="6" fill="#254B91"/></g>' +
        '<g id="mouse" transform="translate(' + (80 + p * 120) + ' ' + (90 - Math.sin(p * Math.PI) * 18) + ')">' +
        '<ellipse cx="70" cy="40" rx="55" ry="28" fill="#7A8A7C"/><circle cx="30" cy="28" r="22" fill="#7A8A7C"/>' +
        '<path d="M120 40 Q160 10 190 50" stroke="#7A8A7C" stroke-width="10" fill="none" stroke-linecap="round"/></g>' +
        '<g id="cheese" transform="translate(' + (220 + p * 40) + ' 130)"><circle r="22" fill="#E6A23C"/><text x="-8" y="8" font-size="20" fill="#F7F6F0" font-family="Georgia,serif">e</text></g>' +
        '</svg></div>' +
        '<div class="anim-controls">' +
        '<button class="btn btn-soft" data-act="media-toggle">' + (state.media.playing ? '暂停' : '播放') + '</button>' +
        '<button class="btn btn-ghost" data-act="media-replay">重播</button>' +
        '<input id="mediaSeek" type="range" min="0" max="' + dur + '" step="0.01" value="' + t.toFixed(2) + '" aria-label="动画进度">' +
        '<span class="meta">' + t.toFixed(1) + 's</span></div>' +
        '<p class="muted">上排是动画时间轴进度；下排是字母对象拖拽（另一类交互）。</p>' +
        '<div class="drag-board" id="dragBoard">' +
        '<div class="drop-slot" style="left:24px;top:48px" data-slot="m">m</div>' +
        '<div class="drop-slot" style="left:100px;top:48px" data-slot="o">o</div>' +
        '<div class="drop-slot" style="left:176px;top:48px" data-slot="u">u</div>' +
        '<div class="drop-slot" style="left:252px;top:48px" data-slot="s">s</div>' +
        '<div class="drag-piece" id="pieceE" style="left:300px;top:48px" data-letter="e">e</div>' +
        '</div>' +
        '<button class="btn btn-ghost btn-block" style="margin-top:8px" data-act="place-e">点击替代：把 e 放回芝士位</button>' +
        '</div>';
    } else if (step === 5) {
      body = '<p class="lead">写一写（原型用点选字母模拟）</p><div class="choice-grid">' +
        w.letters.map(function (ch) { return '<button class="choice" data-act="type-letter" data-ch="' + ch + '">' + ch + '</button>'; }).join('') +
        '</div><p class="meta" id="writeOut">已写：' + (state._typed || '') + '</p>';
    }
    return '<div class="card"><div class="chip">单词专项 · 与主线闭环区分</div><h1>' + w.en + '</h1>' +
      '<div class="stepper">' + steppers + '</div><div class="study-panel">' + body + '</div>' +
      '<div class="grid-2" style="margin-top:14px">' +
      '<button class="btn btn-ghost" data-act="prev-step"' + (step === 0 ? ' disabled' : '') + '>上一步</button>' +
      (step < 5
        ? '<button class="btn btn-primary" data-act="next-step">下一步</button>'
        : '<button class="btn btn-primary" data-act="finish-level">完成本关</button>') +
      '</div></div>';
  }

  function viewStudy() { return studyBody(); }

  function render() {
    parseHash();
    stopMediaLoop();
    if (!(state.view === 'study' && state.studyStep === 4 && !state.studyDone)) state.media.playing = false;
    var html;
    if (state.view === 'login') { app.innerHTML = viewLogin(); bind(); return; }
    switch (state.view) {
      case 'home': html = viewHome(); break;
      case 'quest': html = viewQuest(); break;
      case 'course': html = viewCourse(); break;
      case 'packs': html = viewPacks(); break;
      case 'review': html = viewReview(); break;
      case 'growth': html = viewGrowth(); break;
      case 'profile': html = viewProfile(); break;
      case 'study': html = viewStudy(); break;
      default: html = viewHome();
    }
    app.innerHTML = shell(html, { wide: state.view === 'quest' || state.view === 'packs' });
    bind();
    if (state.view === 'study' && state.studyStep === 4 && !state.studyDone) {
      setupMedia();
      setupDrag();
    }
    if (state.view === 'review' && state.revealed && state.reviewMode && state.reviewMode !== 'home' && state.reviewMode !== 'done') {
      setupSwipe();
    }
  }

  function stopMediaLoop() {
    if (mediaTimer) { cancelAnimationFrame(mediaTimer); mediaTimer = null; }
  }

  function setupMedia() {
    var seek = document.getElementById('mediaSeek');
    if (!seek) return;
    seek.addEventListener('input', function () {
      state.media.t = parseFloat(seek.value) || 0;
      state.media.playing = false;
      render();
    });
    if (state.media.playing) tickMedia();
  }

  function updateAnimDom() {
    var seek = document.getElementById('mediaSeek');
    var door = document.getElementById('door');
    var mouse = document.getElementById('mouse');
    var cheese = document.getElementById('cheese');
    var label = seek && seek.parentElement && seek.parentElement.querySelector('.meta');
    var t = state.media.t;
    var dur = state.media.duration;
    var p = Math.min(1, t / dur);
    if (seek) seek.value = String(t);
    if (label) label.textContent = t.toFixed(1) + 's';
    if (door) door.setAttribute('transform', 'translate(' + (40 + p * 10) + ' 40)');
    if (mouse) mouse.setAttribute('transform', 'translate(' + (80 + p * 120) + ' ' + (90 - Math.sin(p * Math.PI) * 18) + ')');
    if (cheese) cheese.setAttribute('transform', 'translate(' + (220 + p * 40) + ' 130)');
  }

  function tickMedia() {
    var last = performance.now();
    function frame(now) {
      if (!state.media.playing) return;
      var dt = (now - last) / 1000;
      last = now;
      state.media.t += dt;
      if (state.media.t >= state.media.duration) {
        state.media.t = state.media.duration;
        state.media.playing = false;
        updateAnimDom();
        var btn = document.querySelector('[data-act="media-toggle"]');
        if (btn) btn.textContent = '播放';
        return;
      }
      updateAnimDom();
      mediaTimer = requestAnimationFrame(frame);
    }
    mediaTimer = requestAnimationFrame(frame);
  }

  function setupDrag() {
    var piece = document.getElementById('pieceE');
    var board = document.getElementById('dragBoard');
    if (!piece || !board) return;
    var dragging = false, ox = 0, oy = 0;
    function pos(e) {
      var t = e.touches ? e.touches[0] : e;
      var r = board.getBoundingClientRect();
      return { x: t.clientX - r.left, y: t.clientY - r.top };
    }
    function start(e) {
      dragging = true;
      var p = pos(e);
      ox = p.x - piece.offsetLeft;
      oy = p.y - piece.offsetTop;
      e.preventDefault();
    }
    function move(e) {
      if (!dragging) return;
      var p = pos(e);
      piece.style.left = Math.max(0, Math.min(board.clientWidth - 48, p.x - ox)) + 'px';
      piece.style.top = Math.max(0, Math.min(board.clientHeight - 48, p.y - oy)) + 'px';
      e.preventDefault();
    }
    function end() { dragging = false; }
    piece.addEventListener('mousedown', start);
    piece.addEventListener('touchstart', start, { passive: false });
    window.addEventListener('mousemove', move);
    window.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('mouseup', end);
    window.addEventListener('touchend', end);
  }

  function setupSwipe() {
    var card = document.getElementById('flashCard');
    var hint = document.getElementById('swipeHint');
    var wrap = document.getElementById('flashWrap');
    if (!card || !wrap) return;
    var threshold = 88;
    function onStart(e) {
      var t = e.touches ? e.touches[0] : e;
      swipe.on = true; swipe.x0 = t.clientX; swipe.y0 = t.clientY; swipe.dx = 0; swipe.dy = 0;
      swipe.edge = t.clientX < 18 || t.clientX > (window.innerWidth - 18);
      card.classList.add('dragging');
    }
    function onMove(e) {
      if (!swipe.on || swipe.edge || !state.revealed) return;
      var t = e.touches ? e.touches[0] : e;
      swipe.dx = t.clientX - swipe.x0;
      swipe.dy = t.clientY - swipe.y0;
      if (Math.abs(swipe.dy) > Math.abs(swipe.dx) && Math.abs(swipe.dy) > 12) return; // 让出纵向滚动
      if (Math.abs(swipe.dx) > 8) e.preventDefault();
      card.style.transform = 'translateX(' + swipe.dx + 'px) rotate(' + (swipe.dx / 40) + 'deg)';
      if (hint) {
        hint.classList.toggle('show', Math.abs(swipe.dx) > 24);
        hint.querySelector('.left').style.opacity = swipe.dx < 0 ? 1 : .25;
        hint.querySelector('.right').style.opacity = swipe.dx > 0 ? 1 : .25;
      }
    }
    function onEnd() {
      if (!swipe.on) return;
      swipe.on = false;
      card.classList.remove('dragging');
      if (swipe.edge || !state.revealed) { card.style.transform = ''; return; }
      if (Math.abs(swipe.dx) >= threshold && Math.abs(swipe.dx) > Math.abs(swipe.dy)) {
        rateCard(swipe.dx < 0 ? 'again' : 'good');
      } else {
        card.style.transform = '';
        if (hint) hint.classList.remove('show');
      }
    }
    wrap.addEventListener('touchstart', onStart, { passive: true });
    wrap.addEventListener('mousedown', onStart);
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('mousemove', onMove);
    window.addEventListener('touchend', onEnd);
    window.addEventListener('mouseup', onEnd);
  }

  function bind() {
    app.querySelectorAll('[data-go]').forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.preventDefault();
        var path = el.getAttribute('data-go');
        if (path.indexOf('/review') === 0) {
          var q = path.split('?')[1] || '';
          var mode = new URLSearchParams(q).get('mode');
          state.queue = [];
          state.reviewMode = mode || 'home';
        }
        go(path);
      });
    });
    app.querySelectorAll('[data-act]').forEach(function (el) {
      el.addEventListener('click', function (e) {
        var act = el.getAttribute('data-act');
        if (act === 'close-modal') { state.modal = null; render(); }
        else if (act === 'locked') { state.modal = 'paywall'; render(); }
        else if (act === 'pack-tab') { state.packTab = el.getAttribute('data-tab'); render(); }
        else if (act === 'pack-open') { toast('已打开演示词包'); go('/study'); }
        else if (act === 'toggle-growth-detail') { state.growthDetail = !state.growthDetail; render(); }
        else if (act === 'audio') {
          var kind = el.getAttribute('data-kind');
          if (kind === 'en') speak(DATA.word.en, 'en-US');
          else if (kind === 'hint') speak(DATA.word.soundHint, 'zh-CN');
          else speak(DATA.word.soundAssoc, 'zh-CN');
        }
        else if (act === 'choose') {
          state.choice = parseInt(el.getAttribute('data-i'), 10);
          render();
        }
        else if (act === 'reveal-explain') { state.revealExplain = true; render(); }
        else if (act === 'media-toggle') {
          state.media.playing = !state.media.playing;
          if (state.media.t >= state.media.duration) state.media.t = 0;
          render();
        }
        else if (act === 'media-replay') { state.media.t = 0; state.media.playing = true; render(); }
        else if (act === 'place-e') {
          var piece = document.getElementById('pieceE');
          if (piece) { piece.style.left = '252px'; piece.style.top = '48px'; toast('已用点击替代完成放置'); }
        }
        else if (act === 'type-letter') {
          state._typed = (state._typed || '') + el.getAttribute('data-ch');
          render();
        }
        else if (act === 'prev-step') { state.studyStep = Math.max(0, state.studyStep - 1); render(); }
        else if (act === 'next-step') { state.studyStep = Math.min(5, state.studyStep + 1); state.revealExplain = false; render(); }
        else if (act === 'finish-level') {
          // 修复：完成本关进入完成反馈，不被 parseHash 清掉
          state.studyDone = true;
          location.hash = '#/study?done=1';
          render();
        }
        else if (act === 'flip') { state.revealed = true; render(); }
        else if (act === 'rate') { rateCard(el.getAttribute('data-rate')); }
        else if (act === 'undo-now') { undoRate(); }
      });
    });
    var tu = document.getElementById('toastUndo');
    if (tu) tu.querySelector('[data-act="undo-now"]').addEventListener('click', undoRate);
  }

  window.addEventListener('hashchange', render);
  render();
})();
