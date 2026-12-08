// 桩平台骨架：验证"借用个性化学习平台登录"的接入代码时，用它顶替真实平台。
// 纯 Node（>=18，无依赖），按真实平台的响应结构返回；按路径注入故障。
// 用法：node stub-platform-example.mjs  → 监听 7999
// 配合目标应用：PLATFORM_BASE_URL=http://127.0.0.1:7999
// 完整用例（直连断言 5 阶段 + 端到端）见 references/pitfalls.md 的"验证方法"。
import http from 'node:http';

const PORT = 7999;

// ---- 测试夹具：按需增删。覆盖 学生/无班学生/班主任/学科教师/家长/平台管理员/待认领旧号 ----
const users = [
  { id: 1001, username: 'stu01', name: '学生甲', role: 'student', password: 'pw1001', class_id: 7, grade_level: '高二' },
  { id: 1002, username: 'stu02', name: '学生乙', role: 'student', password: '111111', class_id: null, grade_level: '高二' },
  { id: 2001, username: 'teach01', name: '班主任王', role: 'teacher', password: 'pw2001', class_id: 7, grade_level: '高二' },
  { id: 2002, username: 'teach02', name: '学科教师李', role: 'subject_teacher', password: 'pw2002', class_id: null, grade_level: '高二', teacher_class_ids: [7, 8] },
  { id: 3001, username: 'parent01', name: '家长赵', role: 'parent', password: 'pw3001', class_id: null, grade_level: '' },
  { id: 4001, username: 'admin01', name: '平台管理员', role: 'admin', password: 'pw4001', class_id: null, grade_level: '' },
];
const classes = [
  { id: 7, class_name: '高二(3)班', grade: 'high', grade_level: '高二' },
  { id: 8, class_name: '(4)班', grade: 'high', grade_level: '高二' },
];
const tokens = new Map(); // token -> userId
const activeStudentSession = new Map(); // 学生单会话
let seq = 0;

// ---- 故障注入：POST /__stub/fault {html500|html200|hang:true, path?}；path 为空则影响全部接口 ----
let fault = 'none';
let faultPath = null;
let jsonOverridePath = null;
let jsonOverrideBody = null;

function issue(username) {
  const u = users.find((x) => x.username === username);
  const token = `tok_${u.id}_${++seq}`;
  tokens.set(token, u.id);
  if (u.role === 'student') activeStudentSession.set(u.id, token);
  return token;
}
const send = (res, status, body) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
const fail = (res, status, code, message, extra = {}) => send(res, status, { error: { code, message, ...extra } });
const readBody = (req) => new Promise((resolve) => { let raw = ''; req.on('data', (c) => (raw += c)); req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve({}); } }); });

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);

  // 测试辅助接口（不受故障注入影响，务必放在故障判断之前）
  if (req.method === 'GET' && url.pathname === '/health') return send(res, 200, { status: 'ok', service: 'stub-platform' });
  if (req.method === 'GET' && url.pathname === '/__stub/issue') {
    const u = url.searchParams.get('username') || '';
    return users.some((x) => x.username === u) ? send(res, 200, { token: issue(u) }) : send(res, 404, { error: 'no such user' });
  }
  if (req.method === 'POST' && url.pathname === '/__stub/fault') {
    const b = await readBody(req);
    fault = b.html500 ? 'html500' : b.html200 ? 'html200' : b.hang ? 'hang' : 'none';
    faultPath = b.path || null;
    jsonOverridePath = b.jsonOverridePath || null;
    jsonOverrideBody = b.jsonOverrideBody ?? null;
    return send(res, 200, { fault, faultPath });
  }

  if (jsonOverridePath && url.pathname === jsonOverridePath) return send(res, 200, jsonOverrideBody);
  if (!faultPath || url.pathname === faultPath) {
    if (fault === 'html500') { res.writeHead(502, { 'Content-Type': 'text/html' }); return res.end('<html>bad gateway</html>'); }
    if (fault === 'html200') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<html>not json</html>'); }
    if (fault === 'hang') return; // 挂起，让目标应用的超时/熔断生效
  }

  // ---- 公开接口（无需凭证，务必放在凭证校验之前，与真实平台一致）----
  if (req.method === 'GET' && url.pathname === '/api/auth/public/classes') return send(res, 200, { classes });

  // ---- 登录（平台无限流；学生换会话；记录 X-Client-Real-IP 标识）----
  if (req.method === 'POST' && url.pathname === '/api/auth/login') {
    const b = await readBody(req);
    if (!b.username || !b.password) return fail(res, 400, 'MISSING_FIELDS', '用户名和密码为必填项');
    const u = users.find((x) => x.username === b.username);
    if (!u || u.password !== b.password) return fail(res, 401, 'INVALID_CREDENTIALS', '用户名或密码错误', { hasSecurityQuestions: false });
    return send(res, 200, { token: issue(u.username), user: { id: u.id, username: u.username, name: u.name, role: u.role, class_id: u.class_id, grade: 'high', grade_level: u.grade_level } });
  }

  // ---- 凭证核验（学生单会话在这里体现）----
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const uid = token ? tokens.get(token) : undefined;
  const user = users.find((x) => x.id === uid);
  if (!token) return fail(res, 401, 'NO_TOKEN', '未提供认证令牌');
  if (!user) return fail(res, 401, token === 'expired-token' ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN', '认证令牌无效或已过期');
  if (user.role === 'student' && activeStudentSession.get(user.id) !== token) {
    return fail(res, 401, 'SESSION_REPLACED', '您的账号已在其他电脑上登录');
  }

  if (req.method === 'GET' && url.pathname === '/api/auth/me') return send(res, 200, { user: { id: user.id, username: user.username, name: user.name, role: user.role } });
  if (req.method === 'GET' && url.pathname === '/api/student/profile') {
    if (user.role !== 'student') return fail(res, 403, 'FORBIDDEN', '需要学生权限');
    const cls = classes.find((c) => c.id === user.class_id);
    return send(res, 200, { user: { id: user.id, username: user.username, name: user.name, role: user.role, gradeLevel: user.grade_level, class_id: user.class_id, className: cls ? `${cls.grade_level} ${cls.class_name}` : undefined } });
  }
  if (req.method === 'GET' && url.pathname === '/api/parent/teacher/class-info') {
    if (user.role === 'subject_teacher') {
      const first = classes.find((c) => c.id === (user.teacher_class_ids || [])[0]);
      return first ? send(res, 200, { classInfo: first }) : fail(res, 400, 'NO_CLASS', '您尚未分配班级');
    }
    if (user.role !== 'teacher') return fail(res, 403, 'FORBIDDEN', '仅教师可使用此功能');
    const cls = classes.find((c) => c.id === user.class_id);
    return cls ? send(res, 200, { classInfo: cls }) : fail(res, 400, 'NO_CLASS', '您尚未分配班级');
  }
  if (req.method === 'GET' && url.pathname === '/api/parent/subject-teacher/info') {
    if (user.role !== 'subject_teacher') return fail(res, 403, 'FORBIDDEN', '仅学科教师可使用此功能');
    return send(res, 200, { subjectInfo: { id: 3, name: '信息技术' }, classes: classes.filter((c) => (user.teacher_class_ids || []).includes(c.id)) });
  }
  if (req.method === 'PUT' && url.pathname === '/api/auth/profile/password') {
    const b = await readBody(req);
    if (!b.oldPassword || !b.newPassword) return fail(res, 400, 'MISSING_FIELDS', '请输入旧密码和新密码');
    if (String(b.newPassword).length < 6) return fail(res, 400, 'WEAK_PASSWORD', '新密码长度至少为6位');
    if (b.oldPassword !== user.password) return fail(res, 400, 'INVALID_PASSWORD', '旧密码错误');
    user.password = b.newPassword;
    return send(res, 200, { message: '密码修改成功' });
  }

  return fail(res, 404, 'NOT_FOUND', `stub 未实现 ${req.method} ${url.pathname}`);
});

server.listen(PORT, '127.0.0.1', () => console.log(`stub platform on http://127.0.0.1:${PORT}`));
