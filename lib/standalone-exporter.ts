import { TEACHING_SYSTEM_PROMPT } from './system-prompt';
import { TOPIC_PRESETS } from './presets';
import { THREE_VIEWS_SAMPLE_HTML } from './sample-three-views';

function escapeForInlineScriptJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function buildStandaloneGeneratorHtml(): string {
  const sysPromptJson = escapeForInlineScriptJson(TEACHING_SYSTEM_PROMPT);
  const presetsJson = escapeForInlineScriptJson(TOPIC_PRESETS);
  const sampleHtmlJson = escapeForInlineScriptJson(THREE_VIEWS_SAMPLE_HTML);

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>课点工坊 · 知识点单页教学演示生成器（单文件离线版）</title>
<style>
  :root {
    --bg: #f8fafc;
    --card: #ffffff;
    --ink: #0f172a;
    --muted: #475569;
    --border: #e2e8f0;
    --primary: #1d4ed8;
    --primary-hover: #1e40af;
    --primary-soft: #eff6ff;
    --ok: #047857;
    --ok-soft: #ecfdf5;
    --err: #b91c1c;
    --err-soft: #fef2f2;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: var(--bg);
    color: var(--ink);
    font-family: "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif;
    line-height: 1.55;
    font-size: 14px;
  }
  header {
    background: #fff;
    border-bottom: 1px solid var(--border);
    padding: 0 24px;
    height: 60px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
    position: sticky;
    top: 0;
    z-index: 30;
  }
  .brand { font-size: 17px; font-weight: 700; color: var(--ink); white-space: nowrap; }
  .nav-actions { display: flex; gap: 18px; align-items: center; }
  .link-btn {
    background: none; border: none; color: var(--muted); font-size: 13.5px; font-weight: 600;
    cursor: pointer; padding: 6px 4px; font-family: inherit; white-space: nowrap;
  }
  .link-btn:hover { color: var(--ink); }
  .primary-btn {
    background: var(--primary); color: #fff; border: none; border-radius: 8px;
    padding: 8px 16px; font-size: 13.5px; font-weight: 600; cursor: pointer; font-family: inherit;
    white-space: nowrap;
  }
  .primary-btn:hover { background: var(--primary-hover); }
  .primary-btn:disabled { opacity: 0.55; cursor: not-allowed; }
  .sec-btn {
    background: #fff; color: var(--ink); border: 1px solid #cbd5e1; border-radius: 8px;
    padding: 7px 13px; font-size: 13px; font-weight: 600; cursor: pointer; font-family: inherit;
    white-space: nowrap;
  }
  .sec-btn:hover { border-color: var(--primary); color: var(--primary); }
  .hero-band {
    max-width: 1440px; margin: 0 auto; padding: 16px 24px 8px;
    display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 12px;
  }
  .hero-band h1 { margin: 0; font-size: 20px; font-weight: 700; }
  .hero-sub { color: var(--muted); font-size: 13.5px; }
  .workspace {
    max-width: 1440px; margin: 0 auto; padding: 12px 24px 36px;
    display: grid; grid-template-columns: 450px 1fr; gap: 20px; align-items: start;
  }
  @media (max-width: 1024px) {
    .workspace { grid-template-columns: 1fr; }
  }
  .panel {
    background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 18px;
  }
  .presets { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; }
  .preset-btn {
    background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 6px; padding: 5px 10px;
    font-size: 12.5px; font-weight: 600; color: #334155; cursor: pointer; font-family: inherit;
  }
  .preset-btn:hover, .preset-btn.active {
    background: var(--primary-soft); border-color: #93c5fd; color: var(--primary);
  }
  .seg-tabs {
    display: grid; grid-template-columns: 1fr 1fr; gap: 4px; background: #f1f5f9;
    padding: 4px; border-radius: 9px; margin-bottom: 16px;
  }
  .seg-tab {
    border: none; background: transparent; padding: 8px 10px; border-radius: 7px;
    font-size: 13px; font-weight: 600; color: var(--muted); cursor: pointer; font-family: inherit;
  }
  .seg-tab.active { background: #fff; color: var(--ink); box-shadow: 0 1px 2px rgba(0,0,0,0.06); }
  .field { margin-bottom: 12px; }
  .field label { display: block; font-size: 12.5px; font-weight: 600; color: #334155; margin-bottom: 5px; }
  .field input[type="text"], .field input[type="password"], .field select, .field textarea {
    width: 100%; border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 11px;
    font-size: 13.5px; font-family: inherit; color: var(--ink); background: #fff;
  }
  .field textarea { resize: vertical; min-height: 68px; }
  .row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .checks { display: flex; flex-wrap: wrap; gap: 12px; margin: 10px 0 14px; font-size: 13px; }
  .checks label { display: inline-flex; align-items: center; gap: 5px; cursor: pointer; font-weight: 500; }
  .status-box {
    margin-top: 12px; padding: 10px 12px; border-radius: 8px; font-size: 13px; display: none;
  }
  .status-box.info { display: block; background: var(--primary-soft); color: #1e3a8a; border: 1px solid #bfdbfe; }
  .status-box.err { display: block; background: var(--err-soft); color: var(--err); border: 1px solid #fecaca; }
  .status-box.ok { display: block; background: var(--ok-soft); color: var(--ok); border: 1px solid #a7f3d0; }
  .preview-bar {
    display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between;
    padding-bottom: 12px; border-bottom: 1px solid var(--border); margin-bottom: 12px;
  }
  iframe {
    width: 100%; height: 680px; border: 1px solid var(--border); border-radius: 10px; background: #fff;
  }
  .rev-bar {
    margin-top: 12px; display: flex; gap: 8px; align-items: center; flex-wrap: wrap;
  }
  .rev-bar input {
    flex: 1; min-width: 220px; border: 1px solid #cbd5e1; border-radius: 8px; padding: 9px 12px; font-size: 13.5px;
  }
  .modal-mask {
    position: fixed; inset: 0; background: rgba(15, 23, 42, 0.45); display: none;
    align-items: center; justify-content: center; padding: 20px; z-index: 60;
  }
  .modal-mask.open { display: flex; }
  .modal {
    background: #fff; border-radius: 14px; max-width: 560px; width: 100%; padding: 22px;
    max-height: 85vh; overflow-y: auto; border: 1px solid var(--border);
  }
  .modal h3 { margin: 0 0 12px; font-size: 17px; }
  .hist-item {
    border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px; margin-bottom: 8px;
    display: flex; justify-content: space-between; align-items: center; gap: 10px;
  }
</style>
</head>
<body>

<header>
  <div class="brand">课点工坊 · 单页教学演示生成器</div>
  <div class="nav-actions">
    <button class="link-btn" id="btnLoadSample">载入三视图样板</button>
    <button class="link-btn" id="btnOpenHistory">历史记录 (<span id="histCount">0</span>)</button>
    <button class="primary-btn" id="btnOpenSettings">模型设置</button>
  </div>
</header>

<div class="hero-band">
  <h1>输入一个知识点，生成可交互单文件教学演示</h1>
  <div class="hero-sub">单页即学 · 离线可传 · 定制可动手（默认支持 Agnes AI / OpenAI 兼容接口）</div>
</div>

<div class="workspace">
  <section class="panel">
    <div style="font-size:12.5px;font-weight:700;color:#475569;margin-bottom:6px;">示例知识点（点击一键填充）</div>
    <div class="presets" id="presetsBox"></div>

    <div class="seg-tabs">
      <button class="seg-tab active" data-mode="api">一键生成（AI 模型）</button>
      <button class="seg-tab" data-mode="prompt">提示词工厂（免 Key）</button>
    </div>

    <div class="field">
      <label for="fTopic">知识点名称 *（必填）</label>
      <input type="text" id="fTopic" placeholder="例如：三视图、二次函数的图象与性质、光合作用" />
    </div>

    <div class="row-2">
      <div class="field">
        <label for="fSubject">学科</label>
        <select id="fSubject">
          <option>通用技术</option><option>数学</option><option>物理</option><option>化学</option>
          <option>生物</option><option>语文</option><option>英语</option><option>历史</option>
          <option>地理</option><option>政治</option><option>信息技术</option><option>其他</option>
        </select>
      </div>
      <div class="field">
        <label for="fGrade">学段年级</label>
        <select id="fGrade">
          <option>高中</option><option>初中</option><option>中职</option>
          <option>小学高段（5-6年级）</option><option>小学中段（3-4年级）</option><option>小学低段（1-2年级）</option>
        </select>
      </div>
    </div>

    <div class="field">
      <label for="fDifficulty">特别想讲清楚的难点（选填）</label>
      <input type="text" id="fDifficulty" placeholder="例如：虚线是怎么来的；为什么向右平移是减" />
    </div>

    <div class="field">
      <label for="fObjectives">课时目标（选填，2～4条）</label>
      <textarea id="fObjectives" placeholder="留空则由模型自动提炼课标目标"></textarea>
    </div>

    <div class="field">
      <label for="fNotes">课标或教材补充（选填）</label>
      <textarea id="fNotes" style="min-height:52px;" placeholder="可粘贴几句教材原文或课标要求"></textarea>
    </div>

    <div class="field">
      <label for="fLevel">互动强度</label>
      <select id="fLevel">
        <option value="实验室级">实验室级（多表征联动 + 过程演示）</option>
        <option value="标准互动">标准互动（参数控制 + 实时反馈）</option>
        <option value="讲解为主">讲解为主（清晰图解 + 重点高亮）</option>
      </select>
    </div>

    <div class="checks">
      <label><input type="checkbox" id="fQuiz" checked /> 包含巩固练习</label>
      <label><input type="checkbox" id="fAnim" checked /> 需要步骤动画</label>
      <label><input type="checkbox" id="fCanvas" checked /> 允许 3D / Canvas</label>
    </div>

    <div id="apiActions">
      <button class="primary-btn" id="btnGenerate" style="width:100%;padding:11px;">一键生成单页教学演示</button>
      <div class="status-box" id="statusBox"></div>
    </div>

    <div id="promptActions" style="display:none;">
      <button class="primary-btn" id="btnBuildPrompt" style="width:100%;padding:10px;">生成完整提示词（含教学规范）</button>
      <div class="field" style="margin-top:10px;">
        <label>1. 复制此提示词发给任意大模型</label>
        <textarea id="promptOutput" style="min-height:110px;font-family:monospace;font-size:12px;" readonly></textarea>
        <button class="sec-btn" id="btnCopyPrompt" style="margin-top:6px;">复制完整提示词</button>
      </div>
      <div class="field">
        <label>2. 把模型返回的 HTML 粘贴回来</label>
        <textarea id="pasteHtml" style="min-height:95px;font-family:monospace;font-size:12px;" placeholder="粘贴 <!DOCTYPE html>...</html>（带 \`\`\`html 围栏也可自动剥离）"></textarea>
        <button class="sec-btn" id="btnPreviewPaste" style="margin-top:6px;">解析并立即预览</button>
      </div>
    </div>
  </section>

  <section class="panel">
    <div class="preview-bar">
      <div>
        <strong id="previewTitle">当前预览：三视图（官方高质量样板）</strong>
        <span id="previewMeta" style="color:#64748b;font-size:12.5px;margin-left:8px;">单文件离线可交互</span>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button class="sec-btn" id="btnDownload">下载 .html</button>
        <button class="sec-btn" id="btnCopyHtml">复制源码</button>
        <button class="sec-btn" id="btnCopyShare">复制分享说明</button>
        <button class="sec-btn" id="btnClearBlank">新开空白页</button>
      </div>
    </div>

    <iframe id="previewFrame" sandbox="allow-scripts" title="教学演示预览"></iframe>

    <div class="rev-bar">
      <input type="text" id="revInput" placeholder="二次修改意见：如「把练习再出 2 道更难的」「把参数改成可拖动」" />
      <button class="primary-btn" id="btnRevise">增量修改</button>
    </div>
  </section>
</div>

<!-- Settings Modal -->
<div class="modal-mask" id="settingsModal">
  <div class="modal">
    <h3>大模型接口设置</h3>
    <p style="font-size:13px;color:#475569;margin-top:0;">参数仅保存在您当前浏览器的 localStorage 中。默认采用 Agnes AI（OpenAI 兼容格式）。</p>
    <div class="field">
      <label for="sBaseUrl">Base URL</label>
      <input type="text" id="sBaseUrl" placeholder="https://apihub.agnes-ai.com/v1" />
    </div>
    <div class="field">
      <label for="sKey">API Key</label>
      <input type="password" id="sKey" placeholder="sk-..." />
    </div>
    <div class="row-2">
      <div class="field">
        <label for="sModel">文本模型（Text Model）</label>
        <input type="text" id="sModel" placeholder="agnes-2.5-flash" />
      </div>
      <div class="field">
        <label for="sImgModel">图片模型（Image Model）</label>
        <input type="text" id="sImgModel" placeholder="agnes-image-2.1-flash" />
      </div>
    </div>
    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px;">
      <button class="sec-btn" id="btnCloseSettings">取消</button>
      <button class="primary-btn" id="btnSaveSettings">保存设置</button>
    </div>
  </div>
</div>

<!-- History Modal -->
<div class="modal-mask" id="historyModal">
  <div class="modal">
    <h3>本地历史记录</h3>
    <div id="historyList"></div>
    <div style="display:flex;justify-content:flex-end;margin-top:14px;">
      <button class="sec-btn" id="btnCloseHistory">关闭</button>
    </div>
  </div>
</div>

<script>
(function() {
  var SYSTEM_PROMPT = ${sysPromptJson};
  var PRESETS = ${presetsJson};
  var SAMPLE_HTML = ${sampleHtmlJson};

  var LS_BASE = 'kd_agnes_base_url';
  var LS_KEY = 'kd_agnes_api_key';
  var LS_MODEL = 'kd_agnes_text_model';
  var LS_IMG_MODEL = 'kd_agnes_image_model';
  var LS_HIST = 'kd_history_items';

  var DEFAULT_BASE = 'https://apihub.agnes-ai.com/v1';
  var DEFAULT_MODEL = 'agnes-2.5-flash';
  var DEFAULT_IMG_MODEL = 'agnes-image-2.1-flash';

  var currentHtml = SAMPLE_HTML;
  var currentTitle = '三视图';
  var currentMode = 'api';

  var frame = document.getElementById('previewFrame');
  var previewTitle = document.getElementById('previewTitle');
  var statusBox = document.getElementById('statusBox');

  function setStatus(type, msg) {
    if (!msg) { statusBox.className = 'status-box'; statusBox.textContent = ''; return; }
    statusBox.className = 'status-box ' + type;
    statusBox.textContent = msg;
  }

  function loadPreview(html, title, meta) {
    currentHtml = html || '';
    currentTitle = title || '未命名知识点';
    frame.srcdoc = currentHtml || '<!DOCTYPE html><html><body style="font-family:sans-serif;padding:40px;color:#64748b;text-align:center;"><h2>空白预览区</h2><p>请在左侧填写知识点后点击生成，或使用「提示词工厂」粘贴 HTML 预览。</p></body></html>';
    previewTitle.textContent = currentHtml ? ('当前预览：' + currentTitle) : '当前预览：空白页';
    document.getElementById('previewMeta').textContent = meta || '';
  }

  function extractHtml(raw) {
    var t = (raw || '').trim();
    var m = t.match(/\`\`\`(?:html|HTML)?\\s*\\n?([\\s\\S]*?)\`\`\`/);
    if (m && m[1]) t = m[1].trim();
    else t = t.replace(/^\`\`\`(?:html|HTML)?\\s*\\n?/i, '').replace(/\\n?\`\`\`\\s*$/i, '').trim();
    var di = t.search(/<!doctype\\s+html/i);
    var hi = t.search(/<html[\\s>]/i);
    var si = di !== -1 ? di : hi;
    if (si > 0) t = t.slice(si);
    var endM = t.match(/<\\/html>/i);
    if (endM && endM.index !== undefined) t = t.slice(0, endM.index + 7);
    return t.trim();
  }

  function getForm() {
    return {
      topic: document.getElementById('fTopic').value.trim(),
      subject: document.getElementById('fSubject').value,
      grade: document.getElementById('fGrade').value,
      difficulty: document.getElementById('fDifficulty').value.trim(),
      objectives: document.getElementById('fObjectives').value.trim(),
      notes: document.getElementById('fNotes').value.trim(),
      level: document.getElementById('fLevel').value,
      quiz: document.getElementById('fQuiz').checked,
      anim: document.getElementById('fAnim').checked,
      canvas: document.getElementById('fCanvas').checked
    };
  }

  function buildUserMsg(f) {
    var cons = '必须输出完整单文件 HTML；交互针对该知识点定制；可离线打开。';
    if (f.anim) cons += ' 必须包含过程分步动画。';
    if (f.canvas) cons += ' 允许使用 Canvas 2D 或 SVG。';
    return '- 知识点：' + (f.topic || '未填写') + '\\n- 学科：' + f.subject + '\\n- 学段：' + f.grade +
      '\\n- 课时目标：' + (f.objectives || '自动提炼2～4条课标目标') +
      '\\n- 教材/课标摘录：' + (f.notes || '按现行课标执行') +
      '\\n- 最想突破的难点：' + (f.difficulty || '核心认知难点') +
      '\\n- 互动强度：' + f.level + '\\n- 需要练习：' + (f.quiz ? '是' : '否') + '\\n- 约束：' + cons;
  }

  var pBox = document.getElementById('presetsBox');
  PRESETS.forEach(function(p, idx) {
    var b = document.createElement('button');
    b.className = 'preset-btn' + (idx === 0 ? ' active' : '');
    b.textContent = p.badge + ' · ' + p.label;
    b.onclick = function() {
      document.querySelectorAll('.preset-btn').forEach(function(x){ x.classList.remove('active'); });
      b.classList.add('active');
      document.getElementById('fTopic').value = p.form.topic;
      document.getElementById('fSubject').value = p.form.subject;
      document.getElementById('fGrade').value = p.form.grade;
      document.getElementById('fDifficulty').value = p.form.keyDifficulty;
      document.getElementById('fObjectives').value = p.form.objectives;
      document.getElementById('fNotes').value = p.form.curriculumNotes;
      document.getElementById('fLevel').value = p.form.interactionLevel;
      document.getElementById('fQuiz').checked = p.form.includeQuiz;
      document.getElementById('fAnim').checked = p.form.includeStepAnimation;
      document.getElementById('fCanvas').checked = p.form.allowCanvas3D;
    };
    pBox.appendChild(b);
  });

  pBox.firstChild.click();
  loadPreview(SAMPLE_HTML, '三视图（官方高质量样板）', '单文件离线可交互');

  document.querySelectorAll('.seg-tab').forEach(function(tab) {
    tab.onclick = function() {
      document.querySelectorAll('.seg-tab').forEach(function(t){ t.classList.remove('active'); });
      tab.classList.add('active');
      currentMode = tab.getAttribute('data-mode');
      document.getElementById('apiActions').style.display = currentMode === 'api' ? 'block' : 'none';
      document.getElementById('promptActions').style.display = currentMode === 'prompt' ? 'block' : 'none';
    };
  });

  function getHistory() {
    try { return JSON.parse(localStorage.getItem(LS_HIST) || '[]'); } catch(e) { return []; }
  }
  function saveHistoryItem(title, html) {
    var list = getHistory();
    list.unshift({ id: Date.now(), title: title, time: new Date().toLocaleString(), html: html });
    localStorage.setItem(LS_HIST, JSON.stringify(list.slice(0, 20)));
    document.getElementById('histCount').textContent = String(Math.min(20, list.length));
  }
  document.getElementById('histCount').textContent = String(getHistory().length);

  async function callOpenAiWithContinue(userPrompt) {
    var baseUrl = (localStorage.getItem(LS_BASE) || DEFAULT_BASE).trim().replace(/\\/+$/, '');
    var key = (localStorage.getItem(LS_KEY) || '').trim();
    var model = (localStorage.getItem(LS_MODEL) || DEFAULT_MODEL).trim();
    if (!key) throw new Error('离线单文件版请先点击右上角「模型设置」填写 API Key，或切换到「提示词工厂」。');

    var messages = [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: userPrompt }
    ];
    var full = '';
    for (var round = 0; round <= 3; round++) {
      setStatus('info', round === 0 ? ('正在调用 ' + model + ' 生成中...') : ('输出被截断，自动续写第 ' + round + ' 次...'));
      var res = await fetch(baseUrl + '/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + key
        },
        body: JSON.stringify({
          model: model,
          messages: messages,
          max_tokens: 32768,
          temperature: 0.55
        })
      });
      var data = await res.json();
      if (!res.ok) {
        var msg = (data && data.error && data.error.message) || ('HTTP ' + res.status);
        throw new Error(msg);
      }
      var choice = data.choices && data.choices[0];
      var partText = (choice && choice.message && choice.message.content) || '';
      full += partText;
      var cleaned = extractHtml(full);
      if (/<\\/html>\\s*$/i.test(cleaned)) return cleaned;
      if (!partText || round === 3) return cleaned;
      messages.push({ role: 'assistant', content: partText });
      messages.push({ role: 'user', content: '请从断点继续，只输出剩余 HTML，直到 </html> 结束。' });
    }
    return extractHtml(full);
  }

  document.getElementById('btnGenerate').onclick = async function() {
    var f = getForm();
    if (!f.topic) { setStatus('err', '请先填写「知识点名称」。'); return; }
    this.disabled = true;
    try {
      var modelName = (localStorage.getItem(LS_MODEL) || DEFAULT_MODEL).trim();
      var html = await callOpenAiWithContinue(buildUserMsg(f));
      loadPreview(html, f.topic, f.grade + f.subject + ' · ' + modelName + ' 生成');
      saveHistoryItem(f.topic, html);
      setStatus('ok', '生成成功！可直接预览、下载或进行二次修改。');
    } catch (e) {
      setStatus('err', '生成失败：' + (e.message || e));
    } finally {
      this.disabled = false;
    }
  };

  document.getElementById('btnBuildPrompt').onclick = function() {
    var f = getForm();
    var full = '【系统规范】\\n' + SYSTEM_PROMPT + '\\n\\n==============================\\n\\n【本次任务】\\n' + buildUserMsg(f);
    document.getElementById('promptOutput').value = full;
  };
  document.getElementById('btnCopyPrompt').onclick = function() {
    var v = document.getElementById('promptOutput').value;
    if (v) navigator.clipboard.writeText(v);
  };
  document.getElementById('btnPreviewPaste').onclick = function() {
    var raw = document.getElementById('pasteHtml').value;
    var html = extractHtml(raw);
    if (!html || html.length < 100) { alert('未识别到有效 HTML 代码'); return; }
    var topic = getForm().topic || '外部生成教学页';
    loadPreview(html, topic, '外部粘贴预览');
    saveHistoryItem(topic, html);
  };

  document.getElementById('btnRevise').onclick = async function() {
    var ins = document.getElementById('revInput').value.trim();
    if (!ins || !currentHtml) return;
    var revPrompt = '教师修改意见：' + ins + '\\n只输出修改后的完整新 HTML（<!DOCTYPE html> 到 </html>）。\\n上一版 HTML：\\n' + currentHtml;
    if (currentMode === 'prompt') {
      document.getElementById('promptOutput').value = '【系统规范】\\n' + SYSTEM_PROMPT + '\\n\\n【二次修改任务】\\n' + revPrompt;
      alert('已生成二次修改提示词到左侧文本框，复制给模型即可！');
      return;
    }
    this.disabled = true;
    try {
      var html = await callOpenAiWithContinue(revPrompt);
      loadPreview(html, currentTitle, '已完成增量修改');
      saveHistoryItem(currentTitle + '（改）', html);
      setStatus('ok', '增量修改完成！');
    } catch(e) {
      setStatus('err', '修改失败：' + e.message);
    } finally {
      this.disabled = false;
    }
  };

  document.getElementById('btnLoadSample').onclick = function() {
    loadPreview(SAMPLE_HTML, '三视图（官方高质量样板）', '单文件离线可交互');
  };
  document.getElementById('btnDownload').onclick = function() {
    if (!currentHtml) return;
    var blob = new Blob([currentHtml], { type: 'text/html;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (currentTitle.replace(/[\\\\/:*?"<>|]/g, '_') || '教学演示') + '.html';
    a.click();
    URL.revokeObjectURL(a.href);
  };
  document.getElementById('btnCopyHtml').onclick = function() {
    if (currentHtml) navigator.clipboard.writeText(currentHtml);
  };
  document.getElementById('btnCopyShare').onclick = function() {
    var msg = '老师分享给你一份「' + currentTitle + '」单页互动教学演示，下载后直接用手机或电脑浏览器打开即可学习与动手操作，无需安装任何软件或登录。';
    navigator.clipboard.writeText(msg);
  };
  document.getElementById('btnClearBlank').onclick = function() {
    document.getElementById('fTopic').value = '';
    document.getElementById('fDifficulty').value = '';
    document.getElementById('fObjectives').value = '';
    document.getElementById('fNotes').value = '';
    loadPreview('', '', '');
  };

  var sModal = document.getElementById('settingsModal');
  document.getElementById('btnOpenSettings').onclick = function() {
    document.getElementById('sBaseUrl').value = localStorage.getItem(LS_BASE) || DEFAULT_BASE;
    document.getElementById('sKey').value = localStorage.getItem(LS_KEY) || '';
    document.getElementById('sModel').value = localStorage.getItem(LS_MODEL) || DEFAULT_MODEL;
    document.getElementById('sImgModel').value = localStorage.getItem(LS_IMG_MODEL) || DEFAULT_IMG_MODEL;
    sModal.classList.add('open');
  };
  document.getElementById('btnCloseSettings').onclick = function() { sModal.classList.remove('open'); };
  document.getElementById('btnSaveSettings').onclick = function() {
    localStorage.setItem(LS_BASE, document.getElementById('sBaseUrl').value.trim() || DEFAULT_BASE);
    localStorage.setItem(LS_KEY, document.getElementById('sKey').value.trim());
    localStorage.setItem(LS_MODEL, document.getElementById('sModel').value.trim() || DEFAULT_MODEL);
    localStorage.setItem(LS_IMG_MODEL, document.getElementById('sImgModel').value.trim() || DEFAULT_IMG_MODEL);
    sModal.classList.remove('open');
    setStatus('ok', '设置已保存到本地浏览器。');
  };

  var hModal = document.getElementById('historyModal');
  document.getElementById('btnOpenHistory').onclick = function() {
    var list = getHistory();
    var el = document.getElementById('historyList');
    el.innerHTML = list.length ? '' : '<p style="color:#64748b;">暂无本地历史记录。</p>';
    list.forEach(function(item) {
      var row = document.createElement('div');
      row.className = 'hist-item';
      row.innerHTML = '<div><strong>' + item.title.replace(/</g, '&lt;') + '</strong><div style="font-size:12px;color:#64748b;">' + item.time + '</div></div>';
      var openBtn = document.createElement('button');
      openBtn.className = 'sec-btn';
      openBtn.textContent = '载入预览';
      openBtn.onclick = function() {
        loadPreview(item.html, item.title, '来自本地历史');
        hModal.classList.remove('open');
      };
      row.appendChild(openBtn);
      el.appendChild(row);
    });
    hModal.classList.add('open');
  };
  document.getElementById('btnCloseHistory').onclick = function() { hModal.classList.remove('open'); };
})();
</script>
</body>
</html>`;
}
