export const THREE_VIEWS_SAMPLE_HTML = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>三视图 · 高中通用技术</title>
<style>
  :root {
    --bg: #f1f5f9;
    --card: #ffffff;
    --ink: #0f172a;
    --muted: #475569;
    --border: #e2e8f0;
    --primary: #1e40af;
    --primary-light: #eff6ff;
    --primary-border: #bfdbfe;
    --accent-len: #dc2626;
    --accent-height: #0284c7;
    --accent-width: #d97706;
    --ok: #047857;
    --ok-bg: #ecfdf5;
    --err: #b91c1c;
    --err-bg: #fef2f2;
    --note-bg: #fffbeb;
    --note-border: #fde68a;
  }
  * { box-sizing: border-box; }
  html { scroll-behavior: smooth; }
  body {
    margin: 0;
    background: var(--bg);
    color: var(--ink);
    font-family: "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", system-ui, -apple-system, sans-serif;
    line-height: 1.65;
    font-size: 16px;
  }
  .wrap {
    max-width: 1160px;
    margin: 0 auto;
    padding: 0 20px 64px;
  }
  /* Hero */
  .hero {
    background: linear-gradient(135deg, #1e3a8a 0%, #1e40af 65%, #1d4ed8 100%);
    color: #fff;
    padding: 36px 20px 32px;
  }
  .hero-inner {
    max-width: 1160px;
    margin: 0 auto;
  }
  .badge-row {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
    margin-bottom: 12px;
  }
  .badge {
    display: inline-block;
    background: rgba(255,255,255,0.16);
    border: 1px solid rgba(255,255,255,0.28);
    padding: 4px 12px;
    border-radius: 999px;
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.02em;
  }
  .hero h1 {
    margin: 0 0 10px;
    font-size: clamp(28px, 4vw, 40px);
    line-height: 1.2;
    font-weight: 700;
  }
  .essential-q {
    font-size: 18px;
    color: #dbeafe;
    margin: 0 0 12px;
    max-width: 780px;
  }
  .hero-tip {
    display: inline-block;
    background: rgba(15, 23, 42, 0.28);
    border-radius: 10px;
    padding: 8px 14px;
    font-size: 14px;
    color: #e0f2fe;
  }
  /* Sticky Nav */
  .sticky-nav {
    position: sticky;
    top: 0;
    z-index: 40;
    background: rgba(255, 255, 255, 0.94);
    backdrop-filter: blur(8px);
    border-bottom: 1px solid var(--border);
  }
  .nav-inner {
    max-width: 1160px;
    margin: 0 auto;
    padding: 10px 20px;
    display: flex;
    gap: 8px;
    overflow-x: auto;
  }
  .nav-link {
    text-decoration: none;
    color: var(--muted);
    font-size: 14px;
    font-weight: 600;
    padding: 6px 14px;
    border-radius: 999px;
    white-space: nowrap;
    transition: all 0.15s;
  }
  .nav-link:hover {
    background: var(--primary-light);
    color: var(--primary);
  }
  /* Section Cards */
  .card {
    background: var(--card);
    border-radius: 16px;
    border: 1px solid var(--border);
    padding: 28px;
    margin-top: 24px;
    box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
  }
  .sec-title {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 0 0 18px;
    font-size: 22px;
    font-weight: 700;
    color: var(--ink);
    padding-left: 14px;
    border-left: 5px solid var(--primary);
  }
  .lead {
    font-size: 16.5px;
    color: #1e293b;
    margin: 0 0 18px;
  }
  /* Tables */
  .table-wrap {
    overflow-x: auto;
    margin: 16px 0;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 15px;
  }
  th, td {
    text-align: left;
    padding: 11px 14px;
    border-bottom: 1px solid var(--border);
  }
  th {
    background: #f8fafc;
    color: #334155;
    font-weight: 700;
  }
  .note-box {
    background: var(--note-bg);
    border: 1px solid var(--note-border);
    border-radius: 12px;
    padding: 14px 18px;
    margin-top: 16px;
    font-size: 15px;
    color: #78350f;
  }
  .note-box strong { color: #92400e; }

  /* Lab Area */
  .lab-toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 16px;
    border-bottom: 1px solid var(--border);
    margin-bottom: 18px;
  }
  .btn-group {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }
  .group-label {
    font-size: 13px;
    font-weight: 700;
    color: var(--muted);
    margin-right: 4px;
  }
  .pill-btn {
    appearance: none;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #1e293b;
    padding: 7px 15px;
    border-radius: 999px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;
    font-family: inherit;
  }
  .pill-btn:hover {
    border-color: var(--primary);
    color: var(--primary);
  }
  .pill-btn.active {
    background: var(--primary);
    border-color: var(--primary);
    color: #ffffff;
  }
  .pill-btn.len-active {
    background: var(--accent-len);
    border-color: var(--accent-len);
    color: #fff;
  }
  .pill-btn.height-active {
    background: var(--accent-height);
    border-color: var(--accent-height);
    color: #fff;
  }
  .pill-btn.width-active {
    background: var(--accent-width);
    border-color: var(--accent-width);
    color: #fff;
  }
  .pill-btn.drill-active {
    background: #0f766e;
    border-color: #0f766e;
    color: #fff;
  }

  .lab-grid {
    display: grid;
    grid-template-columns: 1fr 1.12fr;
    gap: 20px;
    align-items: stretch;
  }
  @media (max-width: 900px) {
    .lab-grid { grid-template-columns: 1fr; }
  }
  .stage-box {
    background: #f8fafc;
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 14px;
    display: flex;
    flex-direction: column;
  }
  .stage-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 10px;
    gap: 8px;
    flex-wrap: wrap;
  }
  .stage-title {
    font-size: 15px;
    font-weight: 700;
    color: #1e293b;
  }
  .stage-sub {
    font-size: 12.5px;
    color: var(--muted);
  }
  canvas {
    width: 100%;
    height: 360px;
    background: #ffffff;
    border-radius: 10px;
    border: 1px solid #e2e8f0;
    display: block;
    touch-action: none;
  }
  #canvas3d { cursor: grab; }
  #canvas3d:active { cursor: grabbing; }

  .controls-row {
    margin-top: 12px;
    display: flex;
    flex-wrap: wrap;
    gap: 10px 16px;
    align-items: center;
    font-size: 13.5px;
  }
  .slider-item {
    display: flex;
    align-items: center;
    gap: 8px;
    color: #334155;
    font-weight: 600;
  }
  .slider-item input[type="range"] {
    width: 110px;
    accent-color: var(--primary);
  }
  .check-item {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    font-weight: 600;
    color: #1e293b;
    user-select: none;
  }
  .check-item input {
    width: 16px;
    height: 16px;
    accent-color: var(--primary);
  }

  /* Drill Stepper */
  .drill-panel {
    margin-top: 16px;
    background: #f0fdfa;
    border: 1px solid #99f6e4;
    border-radius: 12px;
    padding: 14px 16px;
  }
  .drill-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    margin-bottom: 10px;
  }
  .drill-steps {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .step-chip {
    border: 1px solid #5eead4;
    background: #fff;
    color: #0f766e;
    border-radius: 999px;
    padding: 5px 12px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    font-family: inherit;
  }
  .step-chip.active {
    background: #0f766e;
    color: #fff;
    border-color: #0f766e;
  }
  .live-explain {
    margin-top: 14px;
    background: var(--primary-light);
    border: 1px solid var(--primary-border);
    border-radius: 12px;
    padding: 13px 16px;
    font-size: 15.5px;
    color: #1e3a8a;
    font-weight: 500;
  }

  /* Rules Cards */
  .rules-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 14px;
    margin-bottom: 16px;
  }
  @media (max-width: 768px) {
    .rules-grid { grid-template-columns: 1fr; }
  }
  .rule-card {
    border: 1.5px solid var(--border);
    border-radius: 14px;
    padding: 16px;
    background: #f8fafc;
    cursor: pointer;
    text-align: left;
    transition: all 0.15s;
    font-family: inherit;
  }
  .rule-card:hover { border-color: var(--primary); background: #fff; }
  .rule-card h3 { margin: 0 0 6px; font-size: 17px; color: var(--ink); }
  .rule-card p { margin: 0; font-size: 14.5px; color: var(--muted); }
  .rule-card .hint { display: inline-block; margin-top: 8px; font-size: 12.5px; font-weight: 700; color: var(--primary); }

  /* Steps & Pitfalls */
  .steps-list {
    margin: 0;
    padding-left: 22px;
  }
  .steps-list li {
    margin-bottom: 10px;
    font-size: 16px;
  }
  .pitfall-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 14px;
  }
  @media (max-width: 768px) {
    .pitfall-grid { grid-template-columns: 1fr; }
  }
  .pitfall-item {
    background: #fff8f8;
    border: 1px solid #fecaca;
    border-radius: 12px;
    padding: 14px 16px;
  }
  .pitfall-item h4 {
    margin: 0 0 6px;
    color: #991b1b;
    font-size: 16px;
  }
  .pitfall-item p {
    margin: 0;
    font-size: 14.5px;
    color: #334155;
  }

  /* Quiz */
  .quiz-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
    margin-bottom: 16px;
  }
  .score-box {
    font-size: 16px;
    font-weight: 700;
    color: var(--primary);
    background: var(--primary-light);
    padding: 6px 14px;
    border-radius: 999px;
  }
  .q-card {
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 18px;
    margin-bottom: 16px;
    background: #fcfdff;
  }
  .q-title {
    font-size: 16.5px;
    font-weight: 700;
    margin: 0 0 12px;
  }
  .q-svg-box {
    margin: 10px 0 14px;
    padding: 12px;
    background: #fff;
    border: 1px solid var(--border);
    border-radius: 10px;
    display: inline-block;
    max-width: 100%;
  }
  .opt-list {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 10px;
  }
  @media (max-width: 640px) {
    .opt-list { grid-template-columns: 1fr; }
  }
  .opt-btn {
    text-align: left;
    padding: 11px 14px;
    border-radius: 10px;
    border: 1.5px solid #cbd5e1;
    background: #fff;
    font-size: 15px;
    cursor: pointer;
    font-family: inherit;
    color: var(--ink);
    transition: all 0.15s;
  }
  .opt-btn:hover:not(:disabled) {
    border-color: var(--primary);
    background: var(--primary-light);
  }
  .opt-btn.correct {
    border-color: var(--ok);
    background: var(--ok-bg);
    color: #065f46;
    font-weight: 700;
  }
  .opt-btn.wrong {
    border-color: var(--err);
    background: var(--err-bg);
    color: #991b1b;
  }
  .q-feedback {
    margin-top: 10px;
    padding: 10px 14px;
    border-radius: 10px;
    font-size: 14.5px;
    display: none;
  }
  .q-feedback.show { display: block; }
  .q-feedback.ok { background: var(--ok-bg); color: #065f46; border: 1px solid #a7f3d0; }
  .q-feedback.bad { background: var(--err-bg); color: #991b1b; border: 1px solid #fecaca; }

  footer {
    text-align: center;
    color: var(--muted);
    font-size: 13.5px;
    margin-top: 32px;
  }
</style>
</head>
<body>

<header class="hero">
  <div class="hero-inner">
    <div class="badge-row">
      <span class="badge">高中 · 通用技术</span>
      <span class="badge">技术与设计 1 · 第一角投影法</span>
    </div>
    <h1>三视图</h1>
    <p class="essential-q">本质问题：为什么只画平面上的三个图形，就能把三维物体的形状、大小和内部孔槽交代得一清二楚？</p>
    <div class="hero-tip">操作提示：先在实验室里拖动 3D 积木、点击「长对正 / 高平齐 / 宽相等」，再开启「打孔演示」亲眼看虚线是怎么产生的。</div>
  </div>
</header>

<nav class="sticky-nav" aria-label="本页目录">
  <div class="nav-inner">
    <a class="nav-link" href="#sec-concept">一、建立概念</a>
    <a class="nav-link" href="#sec-lab">二、交互实验室</a>
    <a class="nav-link" href="#sec-rules">三、规律与口诀</a>
    <a class="nav-link" href="#sec-steps">四、方法步骤</a>
    <a class="nav-link" href="#sec-pitfalls">五、易错点</a>
    <a class="nav-link" href="#sec-quiz">六、巩固练习</a>
  </div>
</nav>

<main class="wrap">
  <!-- 一、建立概念 -->
  <section id="sec-concept" class="card">
    <h2 class="sec-title">一、建立概念：从「三个角度拍照」到正投影</h2>
    <p class="lead">
      想象桌面上放着一个异形粉笔盒。只从正前方拍一张照片，你看不出它有多厚，也看不出顶上有没有凹槽；必须分别从<strong>正前方</strong>、<strong>正上方</strong>、<strong>正左方</strong>，用平行光线垂直照射投影面，得到的三个平面图形组合在一起，就是工程技术中的<strong>三视图</strong>。
    </p>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>核心术语</th>
            <th>通俗含义</th>
            <th>工程规定（我国采用第一角投影法）</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>主视图（正面图）</strong></td>
            <td>从物体<strong>正前方</strong>向后看得到的轮廓</td>
            <td>画在图纸<strong>左上方</strong>，反映物体的<strong>长</strong>和<strong>高</strong></td>
          </tr>
          <tr>
            <td><strong>俯视图（平面图）</strong></td>
            <td>从物体<strong>正上方</strong>向下看得到的轮廓</td>
            <td>画在主视图<strong>正下方</strong>，反映物体的<strong>长</strong>和<strong>宽</strong></td>
          </tr>
          <tr>
            <td><strong>左视图（侧面图）</strong></td>
            <td>从物体<strong>正左方</strong>向右看得到的轮廓</td>
            <td>画在主视图<strong>正右方</strong>，反映物体的<strong>高</strong>和<strong>宽</strong></td>
          </tr>
          <tr>
            <td><strong>粗实线</strong></td>
            <td>眼睛直接看得到的棱线、外轮廓</td>
            <td>可见轮廓线一律用粗实线绘制</td>
          </tr>
          <tr>
            <td><strong>细虚线</strong></td>
            <td>被前面结构挡住、看不见但真实存在的线</td>
            <td>不可见轮廓线必须用细虚线表示，绝不能省略</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="note-box">
      <strong>特别规定（第一角画法方位）：</strong>物体放在观察者与投影面之间。因此「从左往右看」得到的左视图，投影到了物体右侧的投影面上——展开图纸后，<strong>左视图写在主视图的右边</strong>，千万别放到左边！
    </div>
  </section>

  <!-- 二、交互实验室 -->
  <section id="sec-lab" class="card">
    <h2 class="sec-title">二、交互实验室：3D 模型 × 三视图 × 打孔虚线实时联动</h2>

    <div class="lab-toolbar">
      <div class="btn-group" role="group" aria-label="选择物体类型">
        <span class="group-label">1. 切换物体：</span>
        <button class="pill-btn active" data-shape="lblock">L 形阶梯块</button>
        <button class="pill-btn" data-shape="wedge">斜切楔形块</button>
        <button class="pill-btn" data-shape="holeblock">带通孔凸台</button>
        <button class="pill-btn" data-shape="slotblock">底部贯通槽</button>
      </div>

      <div class="btn-group" role="group" aria-label="高亮投影规律">
        <span class="group-label">2. 高亮规律：</span>
        <button class="pill-btn" id="hl-len">长对正</button>
        <button class="pill-btn" id="hl-height">高平齐</button>
        <button class="pill-btn" id="hl-width">宽相等</button>
      </div>
    </div>

    <div class="lab-grid">
      <!-- 左侧：3D 实时交互模型 -->
      <div class="stage-box">
        <div class="stage-head">
          <span class="stage-title">三维立体模型（支持鼠标/手指拖动旋转）</span>
          <div class="btn-group">
            <button class="pill-btn" style="padding:4px 10px;font-size:12.5px;" data-view="iso">轴测立体</button>
            <button class="pill-btn" style="padding:4px 10px;font-size:12.5px;" data-view="front">正视(主)</button>
            <button class="pill-btn" style="padding:4px 10px;font-size:12.5px;" data-view="top">俯视</button>
            <button class="pill-btn" style="padding:4px 10px;font-size:12.5px;" data-view="left">左视</button>
          </div>
        </div>
        <canvas id="canvas3d" width="520" height="360" aria-label="可旋转三维立体模型画布"></canvas>
        <div class="controls-row">
          <label class="slider-item">水平旋转
            <input type="range" id="yawSlider" min="-180" max="180" value="-36" />
            <span id="yawVal" style="min-width:38px;">-36°</span>
          </label>
          <label class="slider-item">俯仰角度
            <input type="range" id="pitchSlider" min="-85" max="85" value="28" />
            <span id="pitchVal" style="min-width:34px;">28°</span>
          </label>
        </div>
      </div>

      <!-- 右侧：实时三视图 -->
      <div class="stage-box">
        <div class="stage-head">
          <span class="stage-title">标准三视图（第一角投影实时同步）</span>
          <span class="stage-sub">蓝=可见轮廓 · 红虚=隐藏轮廓</span>
        </div>
        <canvas id="canvas2d" width="560" height="360" aria-label="三视图实时投影画布"></canvas>
        <div class="controls-row">
          <label class="check-item">
            <input type="checkbox" id="toggleGuides" checked />
            显示投影辅助线与 45° 折线
          </label>
          <label class="check-item">
            <input type="checkbox" id="toggleHidden" checked />
            显示不可见轮廓虚线
          </label>
        </div>
      </div>
    </div>

    <!-- 打孔演示虚线成因 -->
    <div class="drill-panel">
      <div class="drill-head">
        <div>
          <strong style="color:#0f766e;font-size:16px;">过程难点专攻：「打孔」演示虚线是怎么来的</strong>
          <div style="font-size:13.5px;color:#115e59;">点击下方按钮或逐步播放，看钻头从正面穿过积木时，三视图如何实时变化</div>
        </div>
        <div class="btn-group">
          <button class="pill-btn" id="btnDrillToggle">开启打孔演示</button>
          <button class="pill-btn" id="btnDrillAuto">自动分步播放</button>
        </div>
      </div>
      <div class="drill-steps" id="drillSteps" style="display:none;">
        <button class="step-chip active" data-step="1">第 1 步：钻头对准正面</button>
        <button class="step-chip" data-step="2">第 2 步：贯穿整个物体</button>
        <button class="step-chip" data-step="3">第 3 步：顺孔看主视图画实线圆</button>
        <button class="step-chip" data-step="4">第 4 步：侧看被挡住画细虚线</button>
      </div>
    </div>

    <div class="live-explain" id="liveExplain">
      当前展示「L 形阶梯块」。拖动左侧 3D 模型或点击上方「长对正 / 高平齐 / 宽相等」，观察右侧三视图如何精准对齐。
    </div>
  </section>

  <!-- 三、规律 / 原理 / 口诀 -->
  <section id="sec-rules" class="card">
    <h2 class="sec-title">三、核心规律与课堂口诀（点击卡片联动实验室高亮）</h2>
    <div class="rules-grid">
      <button class="rule-card" onclick="triggerRule('len')">
        <h3 style="color:var(--accent-len);">1. 主、俯视图：长对正</h3>
        <p>主视图和俯视图都在左边一竖列，它们反映物体的同一段<strong>长度</strong>，每一条竖向边界都必须上下严格对齐。</p>
        <span class="hint">点我在实验室图上高亮红色对齐线 →</span>
      </button>
      <button class="rule-card" onclick="triggerRule('height')">
        <h3 style="color:var(--accent-height);">2. 主、左视图：高平齐</h3>
        <p>主视图和左视图在同一水平行，它们反映物体的同一个<strong>高度</strong>，台阶和顶面高度必须左右水平平齐。</p>
        <span class="hint">点我在实验室图上高亮蓝色水平线 →</span>
      </button>
      <button class="rule-card" onclick="triggerRule('width')">
        <h3 style="color:var(--accent-width);">3. 俯、左视图：宽相等</h3>
        <p>俯视图的上下宽度，通过右下角 <strong>45° 辅助线</strong>折转后，与左视图的左右宽度完全相等，且<strong>靠内侧对应靠内侧</strong>。</p>
        <span class="hint">点我在实验室图上高亮橙色 45° 折线 →</span>
      </button>
    </div>
    <div class="note-box">
      <strong>记忆口诀：</strong>「长对正、高平齐、宽相等；看得见画粗实线，被挡住画细虚线；正面通孔正看圆，侧看两条虚线边。」
    </div>
  </section>

  <!-- 四、方法步骤 -->
  <section id="sec-steps" class="card">
    <h2 class="sec-title">四、画图与识图五步法（照着做不丢分）</h2>
    <ol class="steps-list">
      <li><strong>定主视方向：</strong>选最能反映物体形状特征的一面作为正前方，先画出主视图外轮廓。</li>
      <li><strong>向下对长度：</strong>从主视图每个转折点向下引垂线，保证<strong>长对正</strong>，定出俯视图的左右位置。</li>
      <li><strong>向右平高度：</strong>从主视图每个高度层向右引水平线，保证<strong>高平齐</strong>，定出左视图的上下位置。</li>
      <li><strong>45° 线转宽度：</strong>在俯视图右下方引 45° 斜线，将俯视图的前后宽度折转到左视图中，保证<strong>宽相等</strong>。</li>
      <li><strong>查漏补虚线：</strong>逐一检查孔、槽、台阶背面，凡是被实体挡住但真实存在的轮廓线，补全细虚线（圆孔还需补画中心线）。</li>
    </ol>
  </section>

  <!-- 五、易错点 -->
  <section id="sec-pitfalls" class="card">
    <h2 class="sec-title">五、高频易错点剖析（知道为什么错）</h2>
    <div class="pitfall-grid">
      <div class="pitfall-item">
        <h4>易错 1：忘记画不可见的细虚线</h4>
        <p><strong>为什么错：</strong>学生常凭「正面看到有洞」就只画主视图的圆，到了左视图只看外轮廓是实心长方形就漏画虚线。实际上只要孔洞存在，侧看被侧壁挡住的两条孔壁线必须画成虚线。</p>
      </div>
      <div class="pitfall-item">
        <h4>易错 2：左视图宽度方向画反（前后颠倒）</h4>
        <p><strong>为什么错：</strong>没有使用 45° 辅助线折转。记住「靠近主视图的一侧代表物体后面，远离主视图的一侧代表物体前面」，俯视图下边对应左视图右边。</p>
      </div>
      <div class="pitfall-item">
        <h4>易错 3：斜面投影宽度变窄</h4>
        <p><strong>为什么错：</strong>看到斜切面时误以为投影长度不变。实际上斜面向垂直投影面投影时，倾斜边会缩短成「斜边 × cosθ」，只有平行于投影面的线才反映实长。</p>
      </div>
      <div class="pitfall-item">
        <h4>易错 4：把多个台阶面画成缺边</h4>
        <p><strong>为什么错：</strong>只要物体表面有高度落差（台阶转折线），即使从正面看是同一平面上的重叠，也必须在台阶交界处画一条可见粗实线分界。</p>
      </div>
    </div>
  </section>

  <!-- 六、巩固练习 -->
  <section id="sec-quiz" class="card">
    <div class="quiz-header">
      <h2 class="sec-title" style="margin:0;">六、巩固练习（即时反馈）</h2>
      <div style="display:flex;gap:10px;align-items:center;">
        <span class="score-box" id="scoreBox">得分：0 / 5</span>
        <button class="pill-btn" id="resetQuizBtn">重新练习</button>
      </div>
    </div>

    <div id="quizContainer"></div>
  </section>

  <footer>高中通用技术 · 单页教学演示 · 支持离线打开与教室投屏</footer>
</main>

<script>
(function() {
  // ===== 1. 3D Geometry Models (Real 3D coordinates, x: width-length, y: height, z: depth-front) =====
  // Coordinate system: x in [-1, 1] (left to right), y in [-1, 1] (bottom to top), z in [-1, 1] (back to front)
  // Let's normalize object bounds to x:[0..120], y:[0..90], z:[0..80] centered at (60,45,40)
  function makeBox(x0, y0, z0, x1, y1, z1, color) {
    return { x0, y0, z0, x1, y1, z1, color: color || '#cbd5e1' };
  }

  var SHAPES = {
    lblock: {
      name: 'L 形阶梯块',
      desc: '右侧低、左侧高，前侧平整的经典阶梯块。注意主视图中间有一条阶梯分界实线，左视图上下分层。',
      boxes: [
        makeBox(0, 0, 0, 120, 42, 80, '#dbeafe'),   // base
        makeBox(0, 42, 0, 56, 90, 80, '#bfdbfe')    // left tower
      ],
      wedge: null,
      slot: null
    },
    wedge: {
      name: '斜切楔形块',
      desc: '左侧为高台，右侧切出一个倾斜坡面。注意观察：斜坡在主视图是一条斜线，而在俯视图和左视图中均投影为矩形面！',
      boxes: [
        makeBox(0, 0, 0, 50, 90, 80, '#bfdbfe')
      ],
      // right wedge from x=50..120, y=0..90 sloped down to y=26 at x=120
      wedge: { x0: 50, x1: 120, y0: 0, yLeft: 90, yRight: 26, z0: 0, z1: 80 },
      slot: null
    },
    holeblock: {
      name: '带通孔凸台',
      desc: '长方体底座上带有居中凸台，正前方预留了贯穿前后或居中区域。开启下方「打孔演示」观察虚线如何从无到有！',
      boxes: [
        makeBox(0, 0, 0, 120, 40, 80, '#dbeafe'),
        makeBox(26, 40, 14, 94, 88, 66, '#bfdbfe')
      ],
      wedge: null,
      slot: null,
      defaultHole: { cx: 60, cy: 22, r: 12 }
    },
    slotblock: {
      name: '底部贯通槽',
      desc: '顶部平整，底部中间被挖空一条前后贯通的矩形槽。从正前方能看到缺口，但从左侧看被侧壁完全挡住，左视图必须画水平虚线！',
      boxes: [
        makeBox(0, 0, 0, 32, 84, 80, '#dbeafe'),
        makeBox(88, 0, 0, 120, 84, 80, '#dbeafe'),
        makeBox(32, 34, 0, 88, 84, 80, '#bfdbfe')
      ],
      wedge: null,
      slot: { x0: 32, x1: 88, y0: 0, y1: 34 }
    }
  };

  var state = {
    shapeKey: 'lblock',
    yaw: -36,
    pitch: 28,
    highlight: null, // 'len' | 'height' | 'width' | null
    showGuides: true,
    showHidden: true,
    drillOn: false,
    drillStep: 1, // 1..4
    drillProgress: 0, // 0..1 animation
    autoTimer: null
  };

  var c3 = document.getElementById('canvas3d');
  var ctx3 = c3.getContext('2d');
  var c2 = document.getElementById('canvas2d');
  var ctx2 = c2.getContext('2d');
  var explainEl = document.getElementById('liveExplain');

  function setExplain(txt) {
    explainEl.textContent = txt;
  }

  // ===== 2. Build 3D faces for Painter's Algorithm Rendering =====
  function boxToFaces(b) {
    var x0 = b.x0 - 60, x1 = b.x1 - 60;
    var y0 = b.y0 - 45, y1 = b.y1 - 45;
    var z0 = b.z0 - 40, z1 = b.z1 - 40;
    return [
      { pts: [[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]], shade: 0.96, fill: b.color }, // front (+z)
      { pts: [[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]], shade: 0.72, fill: b.color }, // back (-z)
      { pts: [[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]], shade: 0.82, fill: b.color }, // left (-x)
      { pts: [[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]], shade: 0.78, fill: b.color }, // right (+x)
      { pts: [[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]], shade: 1.00, fill: '#eff6ff' }, // top (+y)
      { pts: [[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]], shade: 0.68, fill: b.color }  // bottom (-y)
    ];
  }

  function wedgeToFaces(w) {
    var x0 = w.x0 - 60, x1 = w.x1 - 60;
    var y0 = w.y0 - 45, yL = w.yLeft - 45, yR = w.yRight - 45;
    var z0 = w.z0 - 40, z1 = w.z1 - 40;
    return [
      { pts: [[x0,y0,z1],[x1,y0,z1],[x1,yR,z1],[x0,yL,z1]], shade: 0.96, fill: '#dbeafe' }, // front
      { pts: [[x1,y0,z0],[x0,y0,z0],[x0,yL,z0],[x1,yR,z0]], shade: 0.72, fill: '#dbeafe' }, // back
      { pts: [[x0,y0,z0],[x0,y0,z1],[x0,yL,z1],[x0,yL,z0]], shade: 0.82, fill: '#dbeafe' }, // left
      { pts: [[x1,y0,z1],[x1,y0,z0],[x1,yR,z0],[x1,yR,z1]], shade: 0.78, fill: '#dbeafe' }, // right
      { pts: [[x0,yL,z1],[x1,yR,z1],[x1,yR,z0],[x0,yL,z0]], shade: 1.00, fill: '#eff6ff' }, // slope top
      { pts: [[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]], shade: 0.68, fill: '#dbeafe' }  // bottom
    ];
  }

  function rotPoint(p, yawRad, pitchRad) {
    var x = p[0], y = p[1], z = p[2];
    // Yaw around Y
    var cy = Math.cos(yawRad), sy = Math.sin(yawRad);
    var x1 = x * cy + z * sy;
    var z1 = -x * sy + z * cy;
    // Pitch around X
    var cp = Math.cos(pitchRad), sp = Math.sin(pitchRad);
    var y2 = y * cp - z1 * sp;
    var z2 = y * sp + z1 * cp;
    return [x1, y2, z2];
  }

  function shadeHex(hex, factor) {
    var r = parseInt(hex.slice(1,3), 16);
    var g = parseInt(hex.slice(3,5), 16);
    var b = parseInt(hex.slice(5,7), 16);
    r = Math.min(255, Math.round(r * factor));
    g = Math.min(255, Math.round(g * factor));
    b = Math.min(255, Math.round(b * factor));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function draw3D() {
    var W = c3.width, H = c3.height;
    ctx3.clearRect(0, 0, W, H);

    // Subtle blueprint grid background
    ctx3.strokeStyle = '#f1f5f9';
    ctx3.lineWidth = 1;
    for (var gx = 0; gx < W; gx += 26) {
      ctx3.beginPath(); ctx3.moveTo(gx, 0); ctx3.lineTo(gx, H); ctx3.stroke();
    }
    for (var gy = 0; gy < H; gy += 26) {
      ctx3.beginPath(); ctx3.moveTo(0, gy); ctx3.lineTo(W, gy); ctx3.stroke();
    }

    var yawRad = state.yaw * Math.PI / 180;
    var pitchRad = state.pitch * Math.PI / 180;
    var scale = 2.05;
    var cx = W * 0.5, cy = H * 0.52;

    var proj = function(p) {
      var rp = rotPoint(p, yawRad, pitchRad);
      return { sx: cx + rp[0] * scale, sy: cy - rp[1] * scale, z: rp[2] };
    };

    var shape = SHAPES[state.shapeKey];
    var faces = [];
    shape.boxes.forEach(function(b) {
      faces = faces.concat(boxToFaces(b));
    });
    if (shape.wedge) {
      faces = faces.concat(wedgeToFaces(shape.wedge));
    }

    var rendered = faces.map(function(f) {
      var pts2 = f.pts.map(proj);
      var avgZ = pts2.reduce(function(acc, p) { return acc + p.z; }, 0) / pts2.length;
      // back-face normal check in screen coords
      var ax = pts2[1].sx - pts2[0].sx, ay = pts2[1].sy - pts2[0].sy;
      var bx = pts2[2].sx - pts2[0].sx, by = pts2[2].sy - pts2[0].sy;
      var cross = ax * by - ay * bx;
      return { pts2: pts2, avgZ: avgZ, shade: f.shade, fill: f.fill, frontFacing: cross < 0 };
    });

    rendered.sort(function(a, b) { return a.avgZ - b.avgZ; });

    rendered.forEach(function(f) {
      if (!f.frontFacing) return;
      ctx3.beginPath();
      ctx3.moveTo(f.pts2[0].sx, f.pts2[0].sy);
      for (var i = 1; i < f.pts2.length; i++) {
        ctx3.lineTo(f.pts2[i].sx, f.pts2[i].sy);
      }
      ctx3.closePath();
      ctx3.fillStyle = shadeHex(f.fill, f.shade);
      ctx3.fill();
      ctx3.strokeStyle = '#1e3a8a';
      ctx3.lineWidth = 1.8;
      ctx3.lineJoin = 'round';
      ctx3.stroke();
    });

    // Draw hole cylinder & drill bit if drillOn
    if (state.drillOn) {
      var holeY = (state.shapeKey === 'slotblock') ? 16 : -22; // relative to center (y0=0 -> -45)
      var holeX = 0; // centered
      var r = 13;
      var zFront = 40, zBack = -40;
      var progress = state.drillStep === 1 ? 0.0 : (state.drillStep >= 2 ? 1.0 : state.drillProgress);

      // Draw translucent tunnel inside block when step >= 2
      if (state.drillStep >= 2) {
        var ringF = [], ringB = [];
        for (var a = 0; a < 20; a++) {
          var ang = a / 20 * Math.PI * 2;
          var px = holeX + Math.cos(ang) * r;
          var py = holeY + Math.sin(ang) * r;
          ringF.push(proj([px, py, zFront]));
          ringB.push(proj([px, py, zBack]));
        }
        // Dashed internal tunnel lines
        ctx3.save();
        ctx3.setLineDash([5, 4]);
        ctx3.strokeStyle = '#dc2626';
        ctx3.lineWidth = 1.8;
        ctx3.beginPath();
        ringB.forEach(function(p, idx) {
          if (idx === 0) ctx3.moveTo(p.sx, p.sy); else ctx3.lineTo(p.sx, p.sy);
        });
        ctx3.closePath();
        ctx3.stroke();
        // Top and bottom hidden edges of tunnel
        var tF = proj([holeX, holeY + r, zFront]), tB = proj([holeX, holeY + r, zBack]);
        var bF = proj([holeX, holeY - r, zFront]), bB = proj([holeX, holeY - r, zBack]);
        ctx3.beginPath();
        ctx3.moveTo(tF.sx, tF.sy); ctx3.lineTo(tB.sx, tB.sy);
        ctx3.moveTo(bF.sx, bF.sy); ctx3.lineTo(bB.sx, bB.sy);
        ctx3.stroke();
        ctx3.restore();

        // Front solid circle
        ctx3.beginPath();
        ringF.forEach(function(p, idx) {
          if (idx === 0) ctx3.moveTo(p.sx, p.sy); else ctx3.lineTo(p.sx, p.sy);
        });
        ctx3.closePath();
        ctx3.fillStyle = 'rgba(15, 23, 42, 0.25)';
        ctx3.fill();
        ctx3.strokeStyle = '#0f172a';
        ctx3.lineWidth = 2;
        ctx3.stroke();
      }

      // Draw drill bit moving in from front (+z)
      var tipZ = state.drillStep === 1 ? 58 : -62;
      var tailZ = tipZ + 56;
      var pTip = proj([holeX, holeY, tipZ]);
      var pTail = proj([holeX, holeY, tailZ]);
      ctx3.save();
      ctx3.strokeStyle = '#0f766e';
      ctx3.lineWidth = 8;
      ctx3.lineCap = 'round';
      ctx3.beginPath();
      ctx3.moveTo(pTail.sx, pTail.sy);
      ctx3.lineTo(pTip.sx, pTip.sy);
      ctx3.stroke();
      ctx3.strokeStyle = '#99f6e4';
      ctx3.lineWidth = 2;
      ctx3.setLineDash([4, 4]);
      ctx3.beginPath();
      ctx3.moveTo(pTail.sx, pTail.sy);
      ctx3.lineTo(pTip.sx, pTip.sy);
      ctx3.stroke();
      ctx3.restore();
    }

    // Draw viewing direction arrows (Front, Top, Left)
    var drawArrowTag = function(p1, p2, label, color) {
      var a = proj(p1), b = proj(p2);
      ctx3.save();
      ctx3.strokeStyle = color;
      ctx3.fillStyle = color;
      ctx3.lineWidth = 2;
      ctx3.beginPath();
      ctx3.moveTo(a.sx, a.sy);
      ctx3.lineTo(b.sx, b.sy);
      ctx3.stroke();
      var ang = Math.atan2(b.sy - a.sy, b.sx - a.sx);
      ctx3.beginPath();
      ctx3.moveTo(b.sx, b.sy);
      ctx3.lineTo(b.sx - 8 * Math.cos(ang - 0.45), b.sy - 8 * Math.sin(ang - 0.45));
      ctx3.lineTo(b.sx - 8 * Math.cos(ang + 0.45), b.sy - 8 * Math.sin(ang + 0.45));
      ctx3.closePath();
      ctx3.fill();
      ctx3.font = 'bold 12px sans-serif';
      ctx3.fillText(label, a.sx - 14, a.sy - 6);
      ctx3.restore();
    };
    drawArrowTag([0, -10, 96], [0, -10, 56], '主视方向', '#1e40af');
    drawArrowTag([0, 95, 0], [0, 58, 0], '俯视', '#0284c7');
    drawArrowTag([-102, 0, 0], [-68, 0, 0], '左视', '#d97706');
  }

  // ===== 3. Draw Accurate Orthographic Three Views =====
  function drawViews() {
    var W = c2.width, H = c2.height;
    ctx2.clearRect(0, 0, W, H);

    // Layout coordinates for First Angle Projection
    // Main View (Front): top-left  [x: 75..235, y: 45..165] (scale 1.33 -> width 120*1.3=156, height 90*1.3=117)
    var s = 1.25;
    var objW = 120 * s; // 150
    var objH = 90 * s;  // 112.5
    var objD = 80 * s;  // 100

    var fx = 66, fy = 40;               // Front view top-left (x: left..right, y: top..bottom)
    var tx = fx, ty = fy + objH + 46;   // Top view (below front view, aligned X)
    var lx = fx + objW + 58, ly = fy;   // Left view (right of front view, aligned Y)

    // 45-degree miter origin
    var miterX = fx + objW + 26;
    var miterY = fy + objH + 22;

    // 1) Projection helper lines & 45° miter line
    if (state.showGuides) {
      ctx2.save();
      ctx2.strokeStyle = '#cbd5e1';
      ctx2.lineWidth = 1.2;
      ctx2.setLineDash([4, 4]);
      // Vertical alignment lines (Front <-> Top)
      [fx, fx + objW].forEach(function(x) {
        ctx2.beginPath(); ctx2.moveTo(x, fy + objH); ctx2.lineTo(x, ty); ctx2.stroke();
      });
      // Horizontal alignment lines (Front <-> Left)
      [fy, fy + objH].forEach(function(y) {
        ctx2.beginPath(); ctx2.moveTo(fx + objW, y); ctx2.lineTo(lx, y); ctx2.stroke();
      });
      // Miter 45 deg line
      ctx2.strokeStyle = '#94a3b8';
      ctx2.beginPath();
      ctx2.moveTo(miterX, miterY);
      ctx2.lineTo(miterX + objD + 38, miterY + objD + 38);
      ctx2.stroke();
      ctx2.font = '12px sans-serif';
      ctx2.fillStyle = '#64748b';
      ctx2.fillText('45°', miterX + objD + 16, miterY + objD + 12);
      ctx2.restore();
    }

    // Helper functions to map object coordinates (0..120, 0..90, 0..80) to view canvases
    // Note: in 3D object, y=0 is bottom, y=90 is top; z=80 is front, z=0 is back.
    // Front view: X = x*s, Y = (90 - y)*s
    // Top view:   X = x*s, Y = (80 - z)*s  (back z=0 is near front view, front z=80 is bottom of top view!)
    // Left view:  looking from left (-x) towards +x: back z=0 is on LEFT (near front view), front z=80 is on RIGHT! Y = (90 - y)*s
    function fRect(x0, y0, x1, y1, dashed) {
      drawRectView(fx + x0*s, fy + (90-y1)*s, (x1-x0)*s, (y1-y0)*s, dashed);
    }
    function tRect(x0, z0, x1, z1, dashed) {
      drawRectView(tx + x0*s, ty + z0*s, (x1-x0)*s, (z1-z0)*s, dashed);
    }
    function lRect(z0, y0, z1, y1, dashed) {
      drawRectView(lx + z0*s, ly + (90-y1)*s, (z1-z0)*s, (y1-y0)*s, dashed);
    }

    function drawRectView(x, y, w, h, dashed) {
      if (dashed && !state.showHidden) return;
      ctx2.save();
      if (dashed) {
        ctx2.setLineDash([6, 4]);
        ctx2.strokeStyle = '#dc2626';
        ctx2.lineWidth = 1.8;
      } else {
        ctx2.strokeStyle = '#1e3a8a';
        ctx2.lineWidth = 2.4;
        ctx2.fillStyle = 'rgba(219, 234, 254, 0.32)';
        ctx2.fillRect(x, y, w, h);
      }
      ctx2.strokeRect(x, y, w, h);
      ctx2.restore();
    }

    function drawPolyFront(pts, dashed) {
      ctx2.save();
      ctx2.beginPath();
      pts.forEach(function(pt, i) {
        var px = fx + pt[0]*s, py = fy + (90 - pt[1])*s;
        if (i === 0) ctx2.moveTo(px, py); else ctx2.lineTo(px, py);
      });
      ctx2.closePath();
      ctx2.fillStyle = 'rgba(219, 234, 254, 0.32)';
      ctx2.fill();
      ctx2.strokeStyle = '#1e3a8a';
      ctx2.lineWidth = 2.4;
      ctx2.stroke();
      ctx2.restore();
    }

    // Draw specific shape's 3 views
    var key = state.shapeKey;
    if (key === 'lblock') {
      // Front
      fRect(0, 0, 120, 42, false);
      fRect(0, 42, 56, 90, false);
      // Top
      tRect(0, 0, 56, 80, false);
      tRect(56, 0, 120, 80, false);
      // Left
      lRect(0, 0, 80, 42, false);
      lRect(0, 42, 80, 90, false);
    } else if (key === 'wedge') {
      // Front
      fRect(0, 0, 50, 90, false);
      drawPolyFront([[50,0],[120,0],[120,26],[50,90]], false);
      // Top
      tRect(0, 0, 50, 80, false);
      tRect(50, 0, 120, 80, false);
      // Left: full height 0..90, plus horizontal edge at y=26 (slope bottom edge seen from left!)
      lRect(0, 0, 80, 90, false);
      lRect(0, 0, 80, 26, false);
    } else if (key === 'holeblock') {
      // Front
      fRect(0, 0, 120, 40, false);
      fRect(26, 40, 94, 88, false);
      // Top
      tRect(0, 0, 120, 80, false);
      tRect(26, 14, 94, 66, false);
      // Left
      lRect(0, 0, 80, 40, false);
      lRect(14, 40, 66, 88, false);
    } else if (key === 'slotblock') {
      // Front: U-shape upside down
      fRect(0, 0, 32, 84, false);
      fRect(88, 0, 120, 84, false);
      fRect(32, 34, 88, 84, false);
      // Top: outer rectangle + TWO hidden dashed lines at x=32 and x=88!
      tRect(0, 0, 120, 80, false);
      if (state.showHidden) {
        ctx2.save();
        ctx2.setLineDash([6, 4]);
        ctx2.strokeStyle = '#dc2626';
        ctx2.lineWidth = 1.9;
        [32, 88].forEach(function(xx) {
          ctx2.beginPath();
          ctx2.moveTo(tx + xx*s, ty);
          ctx2.lineTo(tx + xx*s, ty + 80*s);
          ctx2.stroke();
        });
        ctx2.restore();
      }
      // Left: outer rectangle + horizontal dashed line at y=34!
      lRect(0, 0, 80, 84, false);
      if (state.showHidden) {
        ctx2.save();
        ctx2.setLineDash([6, 4]);
        ctx2.strokeStyle = '#dc2626';
        ctx2.lineWidth = 1.9;
        ctx2.beginPath();
        ctx2.moveTo(lx, ly + (90 - 34)*s);
        ctx2.lineTo(lx + 80*s, ly + (90 - 34)*s);
        ctx2.stroke();
        ctx2.restore();
      }
    }

    // Draw Drilled Hole across all 3 views when drillOn
    if (state.drillOn && state.drillStep >= 2) {
      var hCy = (key === 'slotblock') ? 61 : 23; // height from bottom (0..90)
      var hCx = 60;
      var hR = 13;

      // Step 3+: Front view solid circle + center crosshairs
      ctx2.save();
      var fcx = fx + hCx * s;
      var fcy = fy + (90 - hCy) * s;
      ctx2.beginPath();
      ctx2.arc(fcx, fcy, hR * s, 0, Math.PI * 2);
      ctx2.fillStyle = state.drillStep >= 3 ? 'rgba(15, 118, 110, 0.14)' : 'rgba(220,38,38,0.08)';
      ctx2.fill();
      ctx2.strokeStyle = '#0f766e';
      ctx2.lineWidth = 2.4;
      ctx2.stroke();
      // Centerline
      ctx2.setLineDash([8, 3, 2, 3]);
      ctx2.strokeStyle = '#64748b';
      ctx2.lineWidth = 1;
      ctx2.beginPath();
      ctx2.moveTo(fcx - hR*s - 6, fcy); ctx2.lineTo(fcx + hR*s + 6, fcy);
      ctx2.moveTo(fcx, fcy - hR*s - 6); ctx2.lineTo(fcx, fcy + hR*s + 6);
      ctx2.stroke();
      ctx2.restore();

      // Step 4 (or if showHidden): dashed lines in Top view and Left view!
      if (state.showHidden && state.drillStep >= 2) {
        var highlightDrillSide = (state.drillStep === 4);
        ctx2.save();
        ctx2.setLineDash([6, 4]);
        ctx2.strokeStyle = highlightDrillSide ? '#dc2626' : '#f87171';
        ctx2.lineWidth = highlightDrillSide ? 2.6 : 1.7;
        // Top view vertical dashed lines at x = 60 +- 13
        [hCx - hR, hCx + hR].forEach(function(xx) {
          ctx2.beginPath();
          ctx2.moveTo(tx + xx*s, ty);
          ctx2.lineTo(tx + xx*s, ty + 80*s);
          ctx2.stroke();
        });
        // Left view horizontal dashed lines at y = hCy +- 13
        [hCy - hR, hCy + hR].forEach(function(yy) {
          ctx2.beginPath();
          ctx2.moveTo(lx, ly + (90 - yy)*s);
          ctx2.lineTo(lx + 80*s, ly + (90 - yy)*s);
          ctx2.stroke();
        });
        ctx2.restore();
      }
    }

    // Highlight Rules ('len' | 'height' | 'width')
    if (state.highlight === 'len') {
      ctx2.save();
      ctx2.strokeStyle = '#dc2626';
      ctx2.lineWidth = 2.4;
      ctx2.setLineDash([5, 3]);
      var xs = [0, 120];
      if (key === 'lblock') xs.push(56);
      if (key === 'wedge') xs.push(50);
      if (key === 'holeblock') xs.push(26, 94);
      if (key === 'slotblock') xs.push(32, 88);
      xs.forEach(function(xx) {
        var px = fx + xx*s;
        ctx2.beginPath(); ctx2.moveTo(px, fy - 8); ctx2.lineTo(px, ty + objD + 8); ctx2.stroke();
      });
      ctx2.fillStyle = '#dc2626';
      ctx2.font = 'bold 13px sans-serif';
      ctx2.fillText('主俯「长对正」：竖直方向每一条线上下贯通对齐', fx, ty + objD + 22);
      ctx2.restore();
    } else if (state.highlight === 'height') {
      ctx2.save();
      ctx2.strokeStyle = '#0284c7';
      ctx2.lineWidth = 2.4;
      ctx2.setLineDash([5, 3]);
      var ys = [0, 90];
      if (key === 'lblock') ys.push(42);
      if (key === 'wedge') ys.push(26);
      if (key === 'holeblock') ys.push(40, 88);
      if (key === 'slotblock') ys = [0, 34, 84];
      ys.forEach(function(yy) {
        var py = fy + (90 - yy)*s;
        ctx2.beginPath(); ctx2.moveTo(fx - 8, py); ctx2.lineTo(lx + objD + 8, py); ctx2.stroke();
      });
      ctx2.fillStyle = '#0284c7';
      ctx2.font = 'bold 13px sans-serif';
      ctx2.fillText('主左「高平齐」：水平方向高度层一一对应齐平', fx, fy - 14);
      ctx2.restore();
    } else if (state.highlight === 'width') {
      ctx2.save();
      ctx2.strokeStyle = '#d97706';
      ctx2.lineWidth = 2.4;
      // Draw L-shaped projection ray via 45 deg line for front & back width (z=0 and z=80, plus inner)
      var zs = [0, 80];
      if (key === 'holeblock') zs.push(14, 66);
      zs.forEach(function(zz) {
        var yTopView = ty + zz*s;
        var xLeftView = lx + zz*s;
        // Intersection with 45 deg line: y - miterY = x - miterX -> x = miterX + (yTopView - miterY)
        var ix = miterX + (yTopView - miterY);
        // Wait: to align xLeftView = lx + zz*s, let's draw clean guide path from Top view right edge -> miter -> Left view bottom edge!
        // Let's compute exact miter diagonal passing through (lx + zz*s, ty + zz*s):
        // Note: lx - ty = constant! Let's place diagonal from (lx, ty) backwards? Actually (lx + zz*s, ty + zz*s) IS a 45° line!
        ctx2.beginPath();
        ctx2.setLineDash([5, 3]);
        ctx2.moveTo(tx + objW, yTopView);
        ctx2.lineTo(xLeftView, yTopView);
        ctx2.lineTo(xLeftView, ly + objH);
        ctx2.stroke();
        ctx2.beginPath();
        ctx2.arc(xLeftView, yTopView, 4, 0, Math.PI*2);
        ctx2.fillStyle = '#d97706';
        ctx2.fill();
      });
      // Draw the exact 45-degree reflection line passing through (lx, ty)
      ctx2.setLineDash([]);
      ctx2.lineWidth = 2.6;
      ctx2.beginPath();
      ctx2.moveTo(lx - 12, ty - 12);
      ctx2.lineTo(lx + objD + 12, ty + objD + 12);
      ctx2.stroke();

      ctx2.fillStyle = '#b45309';
      ctx2.font = 'bold 13px sans-serif';
      ctx2.fillText('俯左「宽相等」：45°折线把前后宽度转到左右', lx - 24, ty + objD + 22);
      ctx2.restore();
    }

    // View Labels
    ctx2.fillStyle = '#0f172a';
    ctx2.font = 'bold 14px sans-serif';
    ctx2.fillText('主视图', fx, fy - 12);
    ctx2.fillText('俯视图', tx, ty - 10);
    ctx2.fillText('左视图', lx, ly - 12);
  }

  function renderAll() {
    draw3D();
    drawViews();
  }

  // ===== 4. UI Event Wiring =====
  var yawSlider = document.getElementById('yawSlider');
  var pitchSlider = document.getElementById('pitchSlider');
  var yawVal = document.getElementById('yawVal');
  var pitchVal = document.getElementById('pitchVal');

  function syncSliders() {
    yawSlider.value = state.yaw;
    pitchSlider.value = state.pitch;
    yawVal.textContent = Math.round(state.yaw) + '°';
    pitchVal.textContent = Math.round(state.pitch) + '°';
  }

  yawSlider.addEventListener('input', function() {
    state.yaw = Number(this.value);
    syncSliders();
    renderAll();
  });
  pitchSlider.addEventListener('input', function() {
    state.pitch = Number(this.value);
    syncSliders();
    renderAll();
  });

  // Pointer drag on 3D Canvas
  var dragging = false, lastX = 0, lastY = 0;
  c3.addEventListener('pointerdown', function(e) {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    c3.setPointerCapture(e.pointerId);
  });
  c3.addEventListener('pointermove', function(e) {
    if (!dragging) return;
    var dx = e.clientX - lastX;
    var dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    state.yaw = Math.max(-180, Math.min(180, state.yaw + dx * 0.7));
    state.pitch = Math.max(-85, Math.min(85, state.pitch + dy * 0.6));
    syncSliders();
    draw3D();
  });
  c3.addEventListener('pointerup', function() { dragging = false; });
  c3.addEventListener('pointercancel', function() { dragging = false; });

  // Shape switch buttons
  document.querySelectorAll('[data-shape]').forEach(function(btn) {
    btn.addEventListener('click', function() {
      document.querySelectorAll('[data-shape]').forEach(function(b) { b.classList.remove('active'); });
      this.classList.add('active');
      state.shapeKey = this.getAttribute('data-shape');
      setExplain('已切换为「' + SHAPES[state.shapeKey].name + '」：' + SHAPES[state.shapeKey].desc);
      renderAll();
    });
  });

  // Preset 3D viewing angle buttons
  document.querySelectorAll('[data-view]').forEach(function(btn) {
    btn.addEventListener('click', function() {
      var v = this.getAttribute('data-view');
      if (v === 'iso') { state.yaw = -36; state.pitch = 28; setExplain('已回到立体轴测视角，可同时观察正面、顶面和左侧面。'); }
      if (v === 'front') { state.yaw = 0; state.pitch = 0; setExplain('正视方向：此时你看到的就是「主视图」轮廓！'); }
      if (v === 'top') { state.yaw = 0; state.pitch = 85; setExplain('俯视方向：从正上方往下看，这就是「俯视图」轮廓！'); }
      if (v === 'left') { state.yaw = -90; state.pitch = 0; setExplain('左视方向：从左侧向右看，注意不可见孔槽需要画虚线！'); }
      syncSliders();
      draw3D();
    });
  });

  // Rule highlights
  var hlBtns = {
    len: document.getElementById('hl-len'),
    height: document.getElementById('hl-height'),
    width: document.getElementById('hl-width')
  };
  function updateHlButtons() {
    hlBtns.len.className = 'pill-btn' + (state.highlight === 'len' ? ' len-active' : '');
    hlBtns.height.className = 'pill-btn' + (state.highlight === 'height' ? ' height-active' : '');
    hlBtns.width.className = 'pill-btn' + (state.highlight === 'width' ? ' width-active' : '');
  }
  window.triggerRule = function(ruleKey) {
    state.highlight = (state.highlight === ruleKey) ? null : ruleKey;
    updateHlButtons();
    if (state.highlight === 'len') setExplain('高亮【长对正】：看红色竖直虚线！主视图和俯视图的左右长度边界完全上下对齐。');
    else if (state.highlight === 'height') setExplain('高亮【高平齐】：看蓝色水平虚线！主视图和左视图的每一个高度层左右平齐。');
    else if (state.highlight === 'width') setExplain('高亮【宽相等】：看橙色 45° 折线！俯视图的前后厚度经过 45° 线折转后，与左视图的左右宽度完全相等。');
    else setExplain('已取消规律高亮，可自由操作模型。');
    drawViews();
    document.getElementById('sec-lab').scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  hlBtns.len.addEventListener('click', function() { window.triggerRule('len'); });
  hlBtns.height.addEventListener('click', function() { window.triggerRule('height'); });
  hlBtns.width.addEventListener('click', function() { window.triggerRule('width'); });

  document.getElementById('toggleGuides').addEventListener('change', function() {
    state.showGuides = this.checked;
    drawViews();
  });
  document.getElementById('toggleHidden').addEventListener('change', function() {
    state.showHidden = this.checked;
    setExplain(this.checked ? '已显示不可见轮廓虚线（红色虚线），被实体挡住的孔壁和凹槽一目了然。' : '已隐藏虚线——注意！如果试卷上把虚线也隐藏了，别人就不知道里面是空心还是实心了！');
    drawViews();
  });

  // Drill Animation Logic
  var btnDrillToggle = document.getElementById('btnDrillToggle');
  var btnDrillAuto = document.getElementById('btnDrillAuto');
  var drillStepsEl = document.getElementById('drillSteps');
  var DRILL_TEXT = {
    1: '第 1 步（对准定位）：钻头悬停在物体正前方准备打孔，此时物体内部还是实心的，三视图还没有孔。',
    2: '第 2 步（贯穿实体）：钻头从正面一路钻通到背面！物体内部形成了一条圆柱形通孔通道。',
    3: '第 3 步（顺孔看主视图）：顺着孔的方向正视，圆孔完全可见，因此主视图上画一个「粗实线圆」并加中心十字线。',
    4: '第 4 步（侧看画虚线）：转到俯视图和左视图看——孔被外面的侧壁挡住了看不见，但孔壁真实存在！所以俯视图与左视图分别画出两条对应的「红色细虚线」。'
  };

  function setDrillStep(step) {
    state.drillStep = step;
    document.querySelectorAll('#drillSteps .step-chip').forEach(function(c) {
      c.classList.toggle('active', Number(c.getAttribute('data-step')) === step);
    });
    if (step === 3) { state.yaw = -15; state.pitch = 16; syncSliders(); }
    if (step === 4) { state.yaw = -58; state.pitch = 24; syncSliders(); }
    setExplain(DRILL_TEXT[step]);
    renderAll();
  }

  btnDrillToggle.addEventListener('click', function() {
    state.drillOn = !state.drillOn;
    if (state.autoTimer) { clearInterval(state.autoTimer); state.autoTimer = null; }
    this.classList.toggle('drill-active', state.drillOn);
    this.textContent = state.drillOn ? '退出打孔演示' : '开启打孔演示';
    drillStepsEl.style.display = state.drillOn ? 'flex' : 'none';
    if (state.drillOn) {
      state.showHidden = true;
      document.getElementById('toggleHidden').checked = true;
      setDrillStep(1);
    } else {
      setExplain('已退出打孔演示，恢复原形体三视图。');
      renderAll();
    }
  });

  document.querySelectorAll('#drillSteps .step-chip').forEach(function(chip) {
    chip.addEventListener('click', function() {
      if (state.autoTimer) { clearInterval(state.autoTimer); state.autoTimer = null; }
      setDrillStep(Number(this.getAttribute('data-step')));
    });
  });

  btnDrillAuto.addEventListener('click', function() {
    if (!state.drillOn) {
      btnDrillToggle.click();
    }
    if (state.autoTimer) { clearInterval(state.autoTimer); state.autoTimer = null; }
    var cur = 1;
    setDrillStep(1);
    state.autoTimer = setInterval(function() {
      cur++;
      if (cur > 4) {
        clearInterval(state.autoTimer);
        state.autoTimer = null;
        return;
      }
      setDrillStep(cur);
    }, 1800);
  });

  // ===== 5. Quiz Engine (with inline SVG visual questions) =====
  var QUESTIONS = [
    {
      title: '1. 我国国家标准规定采用第一角投影法绘制三视图。在标准图纸布局中，左视图应该放在主视图的哪个方向？',
      options: ['A. 主视图的正上方', 'B. 主视图的正左方', 'C. 主视图的正右方', 'D. 俯视图的正右方'],
      answer: 2,
      explain: '第一角画法是「人—物—面」，从左向右投影到右侧投影面，展开后左视图位于主视图的正右方。'
    },
    {
      title: '2. 观察下面某零件的主视图与俯视图，哪个选项符合「高平齐、宽相等、虚线准确」的左视图？',
      svg: '<svg width="320" height="145" viewBox="0 0 320 145" xmlns="http://www.w3.org/2000/svg"><rect x="15" y="10" width="90" height="55" fill="#eff6ff" stroke="#1e3a8a" stroke-width="2"/><circle cx="60" cy="37" r="14" fill="#fff" stroke="#1e3a8a" stroke-width="2"/><text x="38" y="8" font-size="11" fill="#475569">主视图(有通孔)</text><rect x="15" y="80" width="90" height="50" fill="#eff6ff" stroke="#1e3a8a" stroke-width="2"/><line x1="46" y1="80" x2="46" y2="130" stroke="#dc2626" stroke-width="1.8" stroke-dasharray="4 3"/><line x1="74" y1="80" x2="74" y2="130" stroke="#dc2626" stroke-width="1.8" stroke-dasharray="4 3"/><text x="38" y="143" font-size="11" fill="#475569">俯视图</text><text x="155" y="45" font-size="13" fill="#1e40af" font-weight="bold">选出正确的左视图 →</text></svg>',
      options: [
        'A. 矩形外框，中间无任何线条',
        'B. 矩形外框，内部有两条水平细虚线（与圆孔上下边缘平齐）',
        'C. 矩形外框，内部有一个实线圆',
        'D. 矩形外框，内部有两条竖直细虚线'
      ],
      answer: 1,
      explain: '主视图上的通孔水平贯穿前后，从左侧看被侧壁遮挡，因此左视图必须画两条与圆孔上下边「高平齐」的水平细虚线。'
    },
    {
      title: '3. 在利用 45° 辅助线检查三视图时，发现俯视图和左视图的宽度不一致，违反了哪条基本规律？',
      options: ['A. 长对正', 'B. 高平齐', 'C. 宽相等', 'D. 视角垂直'],
      answer: 2,
      explain: '主视图与俯视图「长对正」，主视图与左视图「高平齐」，俯视图与左视图「宽相等」。'
    },
    {
      title: '4. 观察下方带底部矩形贯通槽的模型主视图，在绘制它的俯视图时，槽的两侧立壁应该画成什么线？',
      svg: '<svg width="240" height="90" viewBox="0 0 240 90" xmlns="http://www.w3.org/2000/svg"><path d="M20 15 H130 V75 H98 V45 H52 V75 H20 Z" fill="#dbeafe" stroke="#1e3a8a" stroke-width="2"/><text x="145" y="48" font-size="12" fill="#334155">主视图：底部中间凹槽</text></svg>',
      options: [
        'A. 两条粗实线，因为主视图看得到',
        'B. 不用画，俯视图顶面是平的',
        'C. 两条细虚线，因为从上往下看被顶面挡住了',
        'D. 一条中心点画线'
      ],
      answer: 2,
      explain: '从正上方往下看时，顶面挡住了底部凹槽的左右立壁，看不见但客观存在，故俯视图必须画两条细虚线且与主视图槽宽长对正。'
    },
    {
      title: '5. 当一个斜切面（坡面）平行于左视图方向倾倒时，以下关于三视图投影的说法正确的是？',
      options: [
        'A. 主视图中能看到一条斜线，俯视图与左视图中各自投影为一个矩形',
        'B. 三个视图里看到的都是斜线',
        'C. 俯视图的宽度会变成斜边长度，比左视图更宽',
        'D. 斜面在三个视图里都不能画外框线'
      ],
      answer: 0,
      explain: '正面看斜坡积木是一条斜棱线，但从上往下看或从左侧看，斜坡面投影在平面上形成封闭矩形，且投影尺寸严格遵循宽相等与高平齐。'
    }
  ];

  var userAnswers = {};
  var quizContainer = document.getElementById('quizContainer');
  var scoreBox = document.getElementById('scoreBox');

  function updateScore() {
    var correct = 0;
    QUESTIONS.forEach(function(q, idx) {
      if (userAnswers[idx] === q.answer) correct++;
    });
    scoreBox.textContent = '得分：' + correct + ' / ' + QUESTIONS.length;
  }

  function renderQuiz() {
    quizContainer.innerHTML = '';
    userAnswers = {};
    updateScore();
    QUESTIONS.forEach(function(q, qIdx) {
      var card = document.createElement('div');
      card.className = 'q-card';

      var title = document.createElement('div');
      title.className = 'q-title';
      title.textContent = q.title;
      card.appendChild(title);

      if (q.svg) {
        var svgWrap = document.createElement('div');
        svgWrap.className = 'q-svg-box';
        svgWrap.innerHTML = q.svg;
        card.appendChild(svgWrap);
      }

      var optGrid = document.createElement('div');
      optGrid.className = 'opt-list';

      var fb = document.createElement('div');
      fb.className = 'q-feedback';

      q.options.forEach(function(optText, oIdx) {
        var btn = document.createElement('button');
        btn.className = 'opt-btn';
        btn.textContent = optText;
        btn.addEventListener('click', function() {
          if (userAnswers[qIdx] !== undefined) return;
          userAnswers[qIdx] = oIdx;
          var allBtns = optGrid.querySelectorAll('.opt-btn');
          allBtns.forEach(function(b, i) {
            b.disabled = true;
            if (i === q.answer) b.classList.add('correct');
            else if (i === oIdx) b.classList.add('wrong');
          });
          var isOk = (oIdx === q.answer);
          fb.className = 'q-feedback show ' + (isOk ? 'ok' : 'bad');
          fb.textContent = (isOk ? '✓ 回答正确！' : '✗ 回答有误。') + q.explain;
          updateScore();
        });
        optGrid.appendChild(btn);
      });

      card.appendChild(optGrid);
      card.appendChild(fb);
      quizContainer.appendChild(card);
    });
  }

  document.getElementById('resetQuizBtn').addEventListener('click', renderQuiz);
  renderQuiz();
  renderAll();
})();
</script>
</body>
</html>`;
