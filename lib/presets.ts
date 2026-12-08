import { TeacherFormState } from './system-prompt';

export interface TopicPreset {
  id: string;
  label: string;
  badge: string;
  form: TeacherFormState;
}

export const TOPIC_PRESETS: TopicPreset[] = [
  {
    id: 'three-views',
    label: '三视图',
    badge: '高中通用技术',
    form: {
      topic: '三视图',
      subject: '通用技术',
      grade: '高中',
      curriculumNotes:
        '普通高中通用技术必修《技术与设计1》：能识读简单形体的三视图，理解正投影法与我国第一角投影规则，掌握长对正、高平齐、宽相等的三等关系及可见轮廓线与虚线的画法。',
      objectives:
        '1. 理解正投影原理及主视图、俯视图、左视图的摆放方位（第一角投影）。\n2. 掌握三视图「长对正、高平齐、宽相等」的投影规律，并能在图上准确对应尺寸。\n3. 理解被遮挡不可见轮廓线画虚线的原因（如通孔/凹槽），能识读并补全简单形体的三视图。',
      interactionLevel: '实验室级',
      includeQuiz: true,
      includeStepAnimation: true,
      allowCanvas3D: true,
      keyDifficulty: '1. 俯视图与左视图的「宽相等」如何通过 45° 辅助线转换方向；2. 打孔或凹槽在侧看时为什么必须画虚线。',
    },
  },
  {
    id: 'quadratic-function',
    label: '二次函数的图象与性质',
    badge: '初中数学',
    form: {
      topic: '二次函数的图象与性质',
      subject: '数学',
      grade: '初中',
      curriculumNotes:
        '义务教育数学课程标准：能画二次函数 y=a(x-h)²+k 与 y=ax²+bx+c 的图象，通过图象认识开口方向、顶点坐标、对称轴、增减性及最值，理解「左加右减、上加下减」的平移规律。',
      objectives:
        '1. 观察系数 a 的正负与绝对值如何决定抛物线的开口方向与开口大小。\n2. 掌握顶点式 y=a(x-h)²+k 中 h、k 对对称轴和顶点坐标的直接控制。\n3. 理解为什么向左平移是 x+m（而不是 x-m），并能结合图象判断增减区间与最值。',
      interactionLevel: '实验室级',
      includeQuiz: true,
      includeStepAnimation: true,
      allowCanvas3D: false,
      keyDifficulty: '为什么函数图象向右平移 h 个单位时，解析式里变成 (x - h) 而不是 (x + h)？如何一眼看出顶点与最值。',
    },
  },
  {
    id: 'newtons-first-law',
    label: '牛顿第一定律',
    badge: '初中物理',
    form: {
      topic: '牛顿第一定律',
      subject: '物理',
      grade: '初中',
      curriculumNotes:
        '探究阻力对物体运动的影响（斜面小车实验），理解力不是维持物体运动的原因，而是改变物体运动状态的原因；认识惯性是物体固有的属性，只与质量有关。',
      objectives:
        '1. 通过对比毛巾、棉布、木板表面小车滑行距离，理解科学推理法（理想实验）。\n2. 明确「力是改变物体运动状态的原因」，纠正「有力才运动」的生活前概念。\n3. 认识惯性现象，知道惯性大小仅由物体质量决定，与速度无关。',
      interactionLevel: '实验室级',
      includeQuiz: true,
      includeStepAnimation: true,
      allowCanvas3D: false,
      keyDifficulty: '破除「物体运动需要力来维持」的直觉误区；理解理想斜面外推到绝对光滑水平面时的匀速直线运动。',
    },
  },
  {
    id: 'le-chatelier',
    label: '化学平衡移动',
    badge: '高中化学',
    form: {
      topic: '化学平衡移动（勒夏特列原理）',
      subject: '化学',
      grade: '高中',
      curriculumNotes:
        '人教版高中化学选择性必修1：通过浓度、压强、温度对可逆反应（如 2NO₂(g) ⇌ N₂O₄(g)）影响的实验，理解化学平衡移动的方向与「减弱这种改变」的含义。',
      objectives:
        '1. 从微观正逆反应速率（v正 与 v逆）的相对大小变化理解平衡移动本质。\n2. 掌握浓度、压强、温度改变时平衡移动的方向及 v-t 图像特征。\n3. 理解「减弱而不是抵消」——新平衡时的物理量变化趋势。',
      interactionLevel: '实验室级',
      includeQuiz: true,
      includeStepAnimation: true,
      allowCanvas3D: false,
      keyDifficulty: '为什么「减弱这种改变」不是「完全消除改变」？惰性气体恒容/恒压充入对平衡的不同影响。',
    },
  },
  {
    id: 'photosynthesis',
    label: '光合作用',
    badge: '初中生物',
    form: {
      topic: '光合作用的过程与影响因素',
      subject: '生物',
      grade: '初中',
      curriculumNotes:
        '绿色植物利用光能，通过叶绿体将二氧化碳和水转化为储存能量的有机物并释放氧气。需理解原料、产物、场所、条件及光照强度/CO₂ 浓度对光合速率的影响。',
      objectives:
        '1. 准确说出光合作用的原料、条件、场所和产物，写出反应式。\n2. 观察光照强度、CO₂ 浓度和温度变化时气泡产生速率及淀粉合成量的变化。\n3. 能够解释温室大棚增产措施（如补光、增施气肥）的生物学原理。',
      interactionLevel: '实验室级',
      includeQuiz: true,
      includeStepAnimation: true,
      allowCanvas3D: false,
      keyDifficulty: '区分光反应与暗反应（或原料进出气孔路径与叶绿体场所）；理解光饱和点后为什么再增强光照速率不再上升。',
    },
  },
  {
    id: 'classical-chinese-zhi',
    label: '文言文实词与虚词「之」',
    badge: '初中语文',
    form: {
      topic: '文言文高频词「之」的用法辨析',
      subject: '语文',
      grade: '初中',
      curriculumNotes:
        '结合课内经典篇目（《陋室铭》《桃花源记》《曹刿论战》《马说》），归纳「之」作代词、结构助词（的）、主谓之间取消句子独立性、宾语前置标志、动词（去/往）五大用法。',
      objectives:
        '1. 能通过「看前后词性、代指对象、能否删去」三步法快速辨别「之」的词性。\n2. 准确区分「助词·的」与「主谓之间取消句子独立性」两种易混助词用法。\n3. 能在陌生文言句中迁移判断并准确翻译含「之」的句子。',
      interactionLevel: '标准互动',
      includeQuiz: true,
      includeStepAnimation: true,
      allowCanvas3D: false,
      keyDifficulty: '「何陋之有」的宾语前置标志与「无丝竹之乱耳」的主谓取消独立性，学生经常分不清什么时候不翻译。',
    },
  },
  {
    id: 'industrial-revolution',
    label: '工业革命与工厂制度',
    badge: '高中历史',
    form: {
      topic: '工业革命与工厂制度的诞生',
      subject: '历史',
      grade: '高中',
      curriculumNotes:
        '中外历史纲要下：理解英国工业革命从纺织业开始的联动因果链（飞梭→珍妮机→水力纺纱机→改良蒸汽机），认识工厂制度取代手工工场对生产效率、城市化与社会阶层的影响。',
      objectives:
        '1. 梳理第一次工业革命关键发明之间的「技术瓶颈→突破→新瓶颈」因果链。\n2. 对比手工工场与现代工厂制度在动力、分工、时间纪律上的本质差异。\n3. 基于史料辩证认识工业革命带来的生产力飞跃与工人阶级处境问题。',
      interactionLevel: '标准互动',
      includeQuiz: true,
      includeStepAnimation: true,
      allowCanvas3D: false,
      keyDifficulty: '不是孤立背诵发明家和年份，而是看懂「织布变快倒逼纺纱革新、水力受限倒逼蒸汽机普及」的内在驱动力。',
    },
  },
  {
    id: 'thermal-circulation',
    label: '热力环流与风的形成',
    badge: '高中地理',
    form: {
      topic: '热力环流与风的形成',
      subject: '地理',
      grade: '高中',
      curriculumNotes:
        '人教版高中地理必修一：理解地表冷热不均引起大气垂直运动，进而导致同一水平面气压差异，形成热力环流；掌握海陆风、山谷风、城市热岛环流及等压面凹凸规律。',
      objectives:
        '1. 掌握「受热膨胀上升→近地面低压→高空高压」的完整气压变化因果顺序。\n2. 能读懂并绘制弯曲的等压面，准确判断近地面与高空高压低压分布。\n3. 运用热力环流原理解释白天海风与夜晚陆风的成因。',
      interactionLevel: '实验室级',
      includeQuiz: true,
      includeStepAnimation: true,
      allowCanvas3D: false,
      keyDifficulty: '学生常误以为「热的地方气压高」；混淆同一垂直柱上的气压递减规律与同一水平面上的高低压对比。',
    },
  },
  {
    id: 'binary-search',
    label: '二分查找算法',
    badge: '高中信息技术',
    form: {
      topic: '二分查找（折半查找）算法',
      subject: '信息技术',
      grade: '高中',
      curriculumNotes:
        '普通高中信息技术必修1《数据与计算》：理解二分查找的前提条件（有序序列），掌握 left、right、mid 指针的更新规则，会计算最坏查找次数并与顺序查找对比效率。',
      objectives:
        '1. 理解为什么二分查找要求数据必须有序，以及「每次排除一半区间」的核心思想。\n2. 跟踪 left、right、mid 三个指针在每轮比较中的移动过程。\n3. 对比顺序查找与二分查找在数据规模增大时的查找次数差距（O(n) vs O(log₂n)）。',
      interactionLevel: '实验室级',
      includeQuiz: true,
      includeStepAnimation: true,
      allowCanvas3D: false,
      keyDifficulty: 'mid = (left + right) // 2 后为什么更新为 mid + 1 或 mid - 1 而不是 mid（避免死循环）；查找失败的终止条件 left > right。',
    },
  },
];

export function generateDefaultObjectives(topic: string, subject: string, grade: string): string {
  const cleanTopic = topic.trim() || '本节知识点';
  return `1. 理解「${cleanTopic}」的基本概念与核心术语，能用自己的语言向同伴讲清。\n2. 通过${grade}${subject}交互实验操作关键变量，归纳出其中的核心规律或因果关系。\n3. 避开常见认知误区，能独立完成随堂图形/情境巩固练习。`;
}
