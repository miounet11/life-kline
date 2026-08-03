import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Camera,
  ChevronDown,
  CirclePlus,
  Clock3,
  Compass,
  LineChart,
  Link2,
  Loader2,
  RotateCcw,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { Gender, KLinePoint } from '../types';
import {
  buildExperienceChart,
  ExperienceChartResult,
  ExperienceImpact,
  ExperienceProfileInput,
  LifeExperience,
} from '../services/experienceChart';
import SEO from '../components/SEO';
import '../styles/experience-chart.css';

const LifeKLineChart = lazy(() => import('../components/LifeKLineChart'));

const STORAGE_KEY = 'yeex_experience_chart_draft_v1';
const currentYear = new Date().getFullYear();

const encodeShareInput = (value: ExperienceProfileInput) => {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let binary = '';
  bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const decodeShareInput = (value: string): ExperienceProfileInput | null => {
  try {
    const padded = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=');
    const binary = window.atob(padded);
    const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as ExperienceProfileInput;
    if (!parsed.birthDate || !parsed.birthTime || !Array.isArray(parsed.experiences)) return null;
    return parsed;
  } catch {
    return null;
  }
};

const createExperience = (year = currentYear, title = ''): LifeExperience => ({
  id: `experience_${Date.now()}_${Math.random().toString(16).slice(2)}`,
  year,
  title,
  category: '成长',
  impact: 1,
  note: '',
});

const defaultInput = (): ExperienceProfileInput => ({
  name: '',
  birthDate: '1990-06-15',
  birthTime: '12:00',
  gender: Gender.MALE,
  personality: '内静',
  experiences: [createExperience(currentYear - 5, '')],
});

const impactOptions: Array<{ value: ExperienceImpact; label: string }> = [
  { value: 2, label: '重大上升' },
  { value: 1, label: '明显上升' },
  { value: 0, label: '重要转折' },
  { value: -1, label: '明显回落' },
  { value: -2, label: '重大低谷' },
];

const scoreTone = (score: number) => score >= 70
  ? 'text-[#b4412e]'
  : score >= 50
    ? 'text-[#2f6f73]'
    : 'text-[#53616a]';

const PRESET_EXPERIENCES = [
  { label: '＋ 求学突破', category: '求学', impact: 1 as ExperienceImpact, title: '重要求学阶段与方向选定' },
  { label: '＋ 事业转型', category: '事业', impact: -1 as ExperienceImpact, title: '经历事业调整与方向重选' },
  { label: '＋ 突破上升', category: '事业', impact: 2 as ExperienceImpact, title: '能力与资源形成复利上升' },
  { label: '＋ 居住/迁移', category: '迁移', impact: 1 as ExperienceImpact, title: '独立生活或城市迁移' },
  { label: '＋ 成长低谷', category: '成长', impact: -2 as ExperienceImpact, title: '承受重大压力并沉淀积累' },
];

const pointLabel = (point: KLinePoint) => `${point.year}年 · ${point.age}岁`;

const ExperienceChartPage: React.FC = () => {
  const [input, setInput] = useState<ExperienceProfileInput>(defaultInput);
  const [result, setResult] = useState<ExperienceChartResult | null>(null);
  const [selectedPoint, setSelectedPoint] = useState<KLinePoint | null>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [showPillars, setShowPillars] = useState(true);
  const [shareStatus, setShareStatus] = useState('复制分享链接');
  const [error, setError] = useState('');
  const reportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sharedValue = window.location.hash.startsWith('#chart=')
      ? window.location.hash.slice('#chart='.length)
      : '';
    const sharedInput = sharedValue ? decodeShareInput(sharedValue) : null;
    if (sharedInput) {
      setInput(sharedInput);
      buildExperienceChart(sharedInput).then(nextResult => {
        setResult(nextResult);
        setSelectedPoint(nextResult.currentPoint);
      }).catch(() => setError('分享链接中的数据无法生成，请重新填写。'));
      return;
    }
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setInput({ ...defaultInput(), ...JSON.parse(saved) });
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(input));
  }, [input]);

  const updateExperience = <K extends keyof LifeExperience>(id: string, key: K, value: LifeExperience[K]) => {
    setInput(previous => ({
      ...previous,
      experiences: previous.experiences.map(item => item.id === id ? { ...item, [key]: value } : item),
    }));
  };

  const removeExperience = (id: string) => {
    setInput(previous => ({
      ...previous,
      experiences: previous.experiences.filter(item => item.id !== id),
    }));
  };

  const addPresetExperience = (preset: typeof PRESET_EXPERIENCES[0]) => {
    setInput(previous => {
      const birthYear = Number(previous.birthDate.slice(0, 4)) || currentYear - 30;
      const year = previous.experiences.length > 0
        ? Math.min(Math.max(previous.experiences[previous.experiences.length - 1].year + 1, birthYear), birthYear + 100)
        : Math.min(Math.max(currentYear - 2, birthYear), birthYear + 100);
      return {
        ...previous,
        experiences: [
          ...previous.experiences,
          {
            ...createExperience(year, preset.title),
            category: preset.category,
            impact: preset.impact,
          }
        ]
      };
    });
  };

  const fillExample = () => {
    setInput({
      name: '示例人物',
      birthDate: '1988-08-18',
      birthTime: '09:30',
      gender: Gender.FEMALE,
      personality: '外朗',
      experiences: [
        { ...createExperience(2006, '离开家乡求学'), category: '求学', impact: 1, note: '第一次独立生活，眼界明显打开。' },
        { ...createExperience(2014, '事业方向重选'), category: '事业', impact: -1, note: '经历低谷后重新确定长期方向。' },
        { ...createExperience(2020, '完成重要转型'), category: '事业', impact: 2, note: '能力与资源开始形成复利。' },
      ],
    });
    setResult(null);
    setSelectedPoint(null);
  };

  const handleGenerate = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (!input.birthDate || !input.birthTime) {
      setError('请填写完整的出生日期和时间。');
      return;
    }
    if (input.experiences.some(item => item.title.trim() && (item.year < Number(input.birthDate.slice(0, 4)) || item.year > Number(input.birthDate.slice(0, 4)) + 100))) {
      setError('经历年份需要位于出生年份到出生后100年之间。');
      return;
    }

    setLoading(true);
    try {
      const nextResult = await buildExperienceChart(input);
      setResult(nextResult);
      setSelectedPoint(nextResult.currentPoint);
      setTimeout(() => document.getElementById('experience-report')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
    } catch (generationError) {
      console.error(generationError);
      setError('生成失败，请检查出生日期和时间后重试。');
    } finally {
      setLoading(false);
    }
  };

  const handleYearClick = (year: number) => {
    const point = result?.chartData.find(item => item.year === year) || null;
    setSelectedPoint(point);
    if (point) {
      setTimeout(() => {
        document.getElementById('year-detail-card')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 100);
    }
  };

  const exportImage = async () => {
    if (!reportRef.current || !result) return;
    setExporting(true);
    try {
      const html2canvas = (await import('html2canvas')).default;
      const canvas = await html2canvas(reportRef.current, { backgroundColor: '#f6f2e8', scale: 2, useCORS: true });
      const link = document.createElement('a');
      link.download = `${input.name || '我的'}-人生经验图.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } finally {
      setExporting(false);
    }
  };

  const copyShareLink = async () => {
    const url = new URL(window.location.href);
    url.hash = `chart=${encodeShareInput(input)}`;
    try {
      await navigator.clipboard.writeText(url.toString());
      setShareStatus('已复制，可直接分享');
    } catch {
      setShareStatus('复制失败，请重试');
    }
    window.setTimeout(() => setShareStatus('复制分享链接'), 2200);
  };

  const resetAll = () => {
    setInput(defaultInput());
    setResult(null);
    setSelectedPoint(null);
    setError('');
    localStorage.removeItem(STORAGE_KEY);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="experience-page min-h-screen text-[#1f292b]">
      <SEO
        title="人生经验图｜四柱五行与真实经历的人生K线"
        description="用八字四柱、五行喜用、大运流年与真实经历，生成属于自己的人生K线图。"
        url="/"
      />

      <header className="experience-header">
        <a href="#top" className="experience-brand" aria-label="人生经验图首页">
          <span className="experience-brand-mark">人</span>
          <span><b>人生经验图</b><small>Life Experience K-Line</small></span>
        </a>
        <nav className="experience-nav">
          <a href="#create">开始生成</a>
          <a href="#experience-report">查看图表</a>
          <Link to="/legacy">原版深度分析</Link>
        </nav>
        <div className="md:hidden flex items-center gap-3">
          <a href="#create" className="text-xs font-medium text-[#3c4649] px-3 py-2 border border-[rgba(31,41,43,0.2)] rounded">开始</a>
          {result && <a href="#experience-report" className="text-xs font-medium text-[#b4412e] px-3 py-2 border border-[rgba(180,65,46,0.25)] rounded">图表</a>}
        </div>
      </header>

      <main id="top">
        <section className="experience-hero">
          <div className="experience-hero-copy">
            <span className="experience-kicker">不是流水账，是你走过的趋势</span>
            <h1>把一生的<br /><em>起落与转折</em><br />画成一张图</h1>
            <p>沿用原来的人生 K 线逻辑，再加入你亲自记录的重要经历。生辰决定底图，真实经历校准走势，一眼看见自己的高点、低谷和转折。</p>
            <div className="experience-hero-actions">
              <a href="#create" className="experience-primary">生成我的经验图 <ArrowRight size={18} /></a>
              <button type="button" onClick={fillExample} className="experience-secondary" aria-label="填充示例数据">先看示例</button>
            </div>
            <div className="experience-proof-row">
              <span><b>01</b> 四柱、五行与喜用神</span>
              <span><b>02</b> 真实经历锚点</span>
              <span><b>03</b> 100年K线</span>
            </div>
          </div>
          <div className="experience-hero-chart" aria-hidden="true">
            <div className="experience-chart-grid" />
            <svg viewBox="0 0 640 420" role="presentation">
              <defs>
                <linearGradient id="heroLine" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0" stopColor="#2f6f73" />
                  <stop offset="0.58" stopColor="#d1a154" />
                  <stop offset="1" stopColor="#b4412e" />
                </linearGradient>
              </defs>
              <path d="M20 335 C75 285, 112 350, 166 276 S245 190, 292 238 S380 322, 425 208 S520 120, 620 70" fill="none" stroke="url(#heroLine)" strokeWidth="8" strokeLinecap="round" />
              {[74, 164, 286, 424, 548].map((x, index) => (
                <g key={x} transform={`translate(${x} ${[294, 280, 232, 210, 108][index]})`}>
                  <line y1="-32" y2="32" stroke={index % 2 ? '#b4412e' : '#2f6f73'} strokeWidth="3" />
                  <rect x="-8" y="-17" width="16" height="34" rx="2" fill={index % 2 ? '#b4412e' : '#2f6f73'} />
                </g>
              ))}
            </svg>
            <div className="experience-floating-note note-one"><small>转折点</small><b>重新选择方向</b></div>
            <div className="experience-floating-note note-two"><small>上升段</small><b>经验开始复利</b></div>
          </div>
        </section>

        <section id="create" className="experience-create-section">
          <div className="experience-section-heading">
            <span>CREATE YOUR CHART</span>
            <h2>先写下坐标，再标记经历</h2>
            <p>出生信息用于计算原始人生 K 线；你写下的经历会成为图上的真实锚点。</p>
          </div>

          <form onSubmit={handleGenerate} className="experience-form">
            <div className="experience-form-block">
              <div className="experience-form-title"><span>1</span><div><h3>个人坐标</h3><p>沿用原站的基本输入逻辑</p></div></div>
              <div className="experience-field-grid">
                <label><span>姓名</span><input value={input.name} onChange={event => setInput({ ...input, name: event.target.value })} placeholder="请输入姓名" /></label>
                <label><span>性别</span><select value={input.gender} onChange={event => setInput({ ...input, gender: event.target.value as Gender })}><option value={Gender.MALE}>男</option><option value={Gender.FEMALE}>女</option></select></label>
                <label><span>出生日期</span><input type="date" value={input.birthDate} onChange={event => setInput({ ...input, birthDate: event.target.value })} /></label>
                <label><span>出生时间</span><input type="time" value={input.birthTime} onChange={event => setInput({ ...input, birthTime: event.target.value })} /></label>
                <label className="experience-field-wide"><span>性格倾向</span><select value={input.personality} onChange={event => setInput({ ...input, personality: event.target.value })}><option>内静</option><option>外朗</option><option>理性</option><option>感性</option><option>行动型</option><option>观察型</option></select></label>
              </div>
            </div>

            <div className="experience-form-block">
              <div className="experience-form-title experience-form-title-row">
                <div className="flex items-center gap-3"><span>2</span><div><h3>重要经历</h3><p>可选；写得越真实，曲线越像你</p></div></div>
                <button type="button" className="experience-add-button" onClick={() => setInput(previous => ({ ...previous, experiences: [...previous.experiences, createExperience()] }))}><CirclePlus size={16} /> 添加经历</button>
              </div>

              <div className="experience-presets flex flex-wrap gap-2 mb-4 mt-2">
                {PRESET_EXPERIENCES.map((preset, idx) => (
                  <button key={idx} type="button" onClick={() => addPresetExperience(preset)} className="experience-preset-chip">
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="experience-list">
                {input.experiences.length === 0 && <button type="button" className="experience-empty" onClick={() => setInput(previous => ({ ...previous, experiences: [createExperience()] }))}>＋ 添加第一段重要经历</button>}
                {input.experiences.map((experience, index) => (
                  <article key={experience.id} className="experience-entry">
                    <div className="experience-entry-index">{String(index + 1).padStart(2, '0')}</div>
                    <label><span>年份</span><input type="number" inputMode="numeric" pattern="[0-9]*" value={experience.year} onChange={event => updateExperience(experience.id, 'year', Number(event.target.value))} /></label>
                    <label className="experience-entry-title"><span>发生了什么</span><input value={experience.title} onChange={event => updateExperience(experience.id, 'title', event.target.value)} placeholder="例如：第一次创业、离开家乡、事业转型" /></label>
                    <label><span>对你的影响</span><select value={experience.impact} onChange={event => updateExperience(experience.id, 'impact', Number(event.target.value) as ExperienceImpact)}>{impactOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
                    <label><span>类别</span><select value={experience.category} onChange={event => updateExperience(experience.id, 'category', event.target.value)}><option>成长</option><option>求学</option><option>事业</option><option>家庭</option><option>关系</option><option>财富</option><option>健康</option><option>迁移</option></select></label>
                    <label className="experience-entry-note"><span>补充说明</span><input value={experience.note} onChange={event => updateExperience(experience.id, 'note', event.target.value)} placeholder="这段经历怎样改变了你？" /></label>
                    <button type="button" className="experience-delete" onClick={() => removeExperience(experience.id)} aria-label="删除这段经历"><Trash2 size={17} /></button>
                  </article>
                ))}
              </div>
            </div>

            {error && <div className="experience-error">{error}</div>}
            <div className="experience-submit-row">
              <div><Sparkles size={18} /><span>自动计算四柱、大运与100年趋势，经历会直接校准对应年份。</span></div>
              <button type="submit" className="experience-generate" disabled={loading} aria-label="生成人生K线图">{loading ? <><Loader2 size={18} className="animate-spin" /> 正在计算四柱与K线...</> : <><LineChart size={18} /> 生成人生K线图</>}</button>
            </div>
          </form>
        </section>

        {result && (
          <section id="experience-report" className="experience-report-section" ref={reportRef}>
            <div className="experience-report-toolbar no-capture">
              <button type="button" onClick={copyShareLink}><Link2 size={17} /> {shareStatus}</button>
              <button type="button" onClick={exportImage} disabled={exporting}>{exporting ? <><Loader2 size={17} className="animate-spin" /> 正在导出...</> : <><Camera size={17} /> 保存为图片</>}</button>
              <button type="button" onClick={resetAll}><RotateCcw size={17} /> 重新生成</button>
            </div>

            <div className="experience-report-head">
              <div><span>MY LIFE EXPERIENCE K-LINE</span><h2>{input.name ? `${input.name}的人生经验图` : '我的人生经验图'}</h2><p>生辰底图 × {result.recordedExperiences.length} 个真实经历锚点</p></div>
              <div className="experience-current-score"><small>当前指数</small><b className={scoreTone(result.currentPoint.score)}>{result.currentPoint.score}</b><span>{pointLabel(result.currentPoint)}</span></div>
            </div>

            <button type="button" className="experience-pillars-toggle" onClick={() => setShowPillars(previous => !previous)}><Compass size={16} /> {showPillars ? '收起' : '展开'}命盘底图 <ChevronDown size={15} className={showPillars ? 'rotate-180' : ''} /></button>
            {showPillars && (
              <div className="experience-profile-panel">
                <div className="experience-pillar-grid">
                  {result.profile.pillarDetails.map(item => (
                    <article key={item.label}>
                      <span>{item.label} · {item.tenGod}</span>
                      <b>{item.text}</b>
                      <small>{item.element} · 纳音 {item.naYin}</small>
                    </article>
                  ))}
                  <article className="experience-cycle-card"><span>起运方式</span><b>{result.profile.startAge}岁 · {result.profile.direction}</b><small>首步大运 {result.profile.firstDaYun}</small></article>
                </div>
                <div className="experience-element-panel">
                  <div className="experience-element-summary">
                    <span>日主与喜用</span>
                    <b>{result.profile.dayMaster.stem}{result.profile.dayMaster.element} · {result.profile.dayMaster.strength}</b>
                    <p>{result.profile.summary}</p>
                    <div>{result.profile.dayMaster.usefulElements.map(element => <em key={element}>{element}</em>)}</div>
                  </div>
                  <div className="experience-element-bars">
                    {result.profile.elementBalance.map(item => (
                      <div key={item.element}><span>{item.element}</span><i><b style={{ width: `${item.percentage}%` }} /></i><small>{item.percentage}%</small></div>
                    ))}
                  </div>
                </div>
                <div className="experience-decades">
                  {result.profile.decadeCycles.map(cycle => (
                    <span key={`${cycle.startAge}-${cycle.pillar}`}><small>{cycle.startAge}-{cycle.endAge}岁</small><b>{cycle.pillar}</b><em>{cycle.element}运</em></span>
                  ))}
                </div>
              </div>
            )}

            <div className="experience-chart-shell">
              <div className="experience-chart-title"><div><h3>人生K线</h3><p>绿柱为上升，红柱为回落；拖动底部范围可查看不同阶段</p></div><div className="experience-chart-legend"><span><i className="up" />上升</span><span><i className="down" />回落</span></div></div>
              <Suspense fallback={<div className="experience-chart-loading"><Loader2 className="animate-spin" /> 图表加载中</div>}>
                <LifeKLineChart data={result.chartData} currentAge={result.currentAge} onYearClick={handleYearClick} />
              </Suspense>
            </div>

            <div className="experience-metric-grid">
              <article><TrendingUp /><span>已走过的高点</span><b>{pointLabel(result.peakPoint)}</b><small>指数 {result.peakPoint.score}</small></article>
              <article><Compass /><span>变化最大的转折</span><b>{pointLabel(result.turningPoint)}</b><small>{result.turningPoint.events?.[0]?.title || result.turningPoint.daYun}</small></article>
              <article><CalendarDays /><span>真实经历锚点</span><b>{result.recordedExperiences.length} 段</b><small>已写入年度走势</small></article>
              <article><Clock3 /><span>当前阶段</span><b>{result.currentPoint.daYun}大运</b><small>{result.profile.direction} · {result.currentAge}岁</small></article>
            </div>

            <div className="experience-stage-guide">
              <div className="experience-chart-title"><div><h3>人生阶段K线</h3><p>把命盘底图、真实经历与100年走势拆成四个最容易看懂的阶段坐标</p></div></div>
              <div>
                <article><span>开盘</span><b>{input.birthDate.slice(0, 4)}年 · {result.profile.pillars[0]}</b><p>以出生四柱为人生K线的基础坐标。</p></article>
                <article><span>高点</span><b>{pointLabel(result.peakPoint)}</b><p>已走过区间指数最高为 {result.peakPoint.score}。</p></article>
                <article><span>回撤</span><b>{pointLabel(result.troughPoint)}</b><p>低点指数 {result.troughPoint.score}，可对照当时经历复盘。</p></article>
                <article><span>后续高位</span><b>{pointLabel(result.nextPeakPoint)}</b><p>{result.nextPeakPoint.ganZhi}流年 · {result.nextPeakPoint.daYun}大运。</p></article>
              </div>
            </div>

            {selectedPoint && (
              <div id="year-detail-card" className="experience-year-detail">
                <div className="experience-year-score"><small>{selectedPoint.ganZhi}年</small><b>{selectedPoint.score}</b><span>经验指数</span></div>
                <div><span className="experience-detail-label">{pointLabel(selectedPoint)} · {selectedPoint.daYun}大运</span><h3>{selectedPoint.events?.[0]?.title || (selectedPoint.score >= 65 ? '这一年处于上升区间' : selectedPoint.score >= 45 ? '这一年处于转换区间' : '这一年处于蓄力区间')}</h3><p>{selectedPoint.reason}</p></div>
              </div>
            )}

            {result.recordedExperiences.length > 0 && <div className="experience-timeline"><div className="experience-chart-title"><div><h3>我的经历锚点</h3><p>这些真实事件已经改变对应年份及前后阶段的走势</p></div></div>{result.recordedExperiences.map(item => <article key={item.id}><time>{item.year}</time><span className={item.impact > 0 ? 'rise' : item.impact < 0 ? 'fall' : 'turn'} /><div><b>{item.title}</b><small>{item.category} · {impactOptions.find(option => option.value === item.impact)?.label}</small>{item.note && <p>{item.note}</p>}</div></article>)}</div>}
          </section>
        )}
      </main>

      <footer className="experience-footer"><span>人生经验图</span><p>把经历留下，把趋势看清。</p><a href="#top">回到顶部 ↑</a></footer>
    </div>
  );
};

export default ExperienceChartPage;
