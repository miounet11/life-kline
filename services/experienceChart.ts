import { Gender, KLinePoint, TimelineEvent } from '../types';

export type ExperienceImpact = -2 | -1 | 0 | 1 | 2;

export interface LifeExperience {
  id: string;
  year: number;
  title: string;
  category: string;
  impact: ExperienceImpact;
  note: string;
}

export interface ExperienceProfileInput {
  name: string;
  birthDate: string;
  birthTime: string;
  gender: Gender;
  personality: string;
  experiences: LifeExperience[];
}

export interface CalculatedLifeProfile {
  pillars: [string, string, string, string];
  startAge: number;
  firstDaYun: string;
  direction: string;
}

export interface ExperienceChartResult {
  profile: CalculatedLifeProfile;
  chartData: KLinePoint[];
  currentAge: number;
  currentPoint: KLinePoint;
  peakPoint: KLinePoint;
  turningPoint: KLinePoint;
  recordedExperiences: LifeExperience[];
}

const TIAN_GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const DI_ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const JIA_ZI = Array.from({ length: 60 }, (_, index) => TIAN_GAN[index % 10] + DI_ZHI[index % 12]);

const STEM_ELEMENT: Record<string, string> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};

const GENERATES: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const CONTROLS: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
const BRANCH_CLASHES = [['子', '午'], ['丑', '未'], ['寅', '申'], ['卯', '酉'], ['辰', '戌'], ['巳', '亥']];
const BRANCH_COMBINATIONS = [['子', '丑'], ['寅', '亥'], ['卯', '戌'], ['辰', '酉'], ['巳', '申'], ['午', '未']];

const clamp = (value: number, min = 10, max = 96) => Math.max(min, Math.min(max, Math.round(value)));

const branchRelation = (left: string, right: string) => {
  if (BRANCH_CLASHES.some(pair => pair.includes(left) && pair.includes(right))) return 'clash';
  if (BRANCH_COMBINATIONS.some(pair => pair.includes(left) && pair.includes(right))) return 'combination';
  if (left === right) return 'same';
  return 'neutral';
};

const eventToTimeline = (experience: LifeExperience): TimelineEvent => ({
  id: experience.id,
  year: experience.year,
  type: 'personal',
  title: experience.title,
  description: experience.note || experience.category,
  sentiment: experience.impact > 0 ? 'positive' : experience.impact < 0 ? 'negative' : 'neutral',
  icon: experience.impact > 0 ? 'trending-up' : experience.impact < 0 ? 'trending-down' : 'milestone',
  isFuture: experience.year > new Date().getFullYear(),
});

const scoreYear = (yearGanZhi: string, daYun: string, dayPillar: string) => {
  const dayMaster = dayPillar[0];
  const dayBranch = dayPillar[1];
  const dayElement = STEM_ELEMENT[dayMaster];
  const yearStem = yearGanZhi[0];
  const yearBranch = yearGanZhi[1];
  const yearElement = STEM_ELEMENT[yearStem];
  let score = 50;

  if (yearStem === dayMaster) score += 8;
  else if (yearElement === dayElement) score += 5;
  else if (GENERATES[dayElement] === yearElement) score += 10;
  else if (CONTROLS[dayElement] === yearElement) score += 15;
  else if (GENERATES[yearElement] === dayElement) score += 8;
  else if (CONTROLS[yearElement] === dayElement) score -= 12;

  const relation = branchRelation(dayBranch, yearBranch);
  if (relation === 'clash') score -= 18;
  if (relation === 'combination') score += 15;
  if (relation === 'same') score += 5;

  if (daYun && daYun !== '童限') {
    const daYunElement = STEM_ELEMENT[daYun[0]];
    if (GENERATES[dayElement] === daYunElement || CONTROLS[dayElement] === daYunElement) score += 8;
    if (CONTROLS[daYunElement] === dayElement) score -= 8;
    const daYunRelation = branchRelation(daYun[1], yearBranch);
    if (daYunRelation === 'clash') score -= 10;
    if (daYunRelation === 'combination') score += 10;
  }

  const yearHash = yearGanZhi.charCodeAt(0) + yearGanZhi.charCodeAt(1);
  const deterministicWave = ((yearHash * 7) % 11) - 5;
  return score + deterministicWave;
};

const experienceAdjustment = (year: number, experiences: LifeExperience[]) => experiences.reduce((total, experience) => {
  const distance = Math.abs(experience.year - year);
  if (distance > 3) return total;
  const decay = [1, 0.58, 0.3, 0.14][distance];
  return total + experience.impact * 13 * decay;
}, 0);

const reasonForScore = (ganZhi: string, daYun: string, score: number, experiences: LifeExperience[]) => {
  const eventText = experiences.length
    ? `这一年记录了「${experiences.map(item => item.title).join('、')}」，已作为真实经历锚点写入曲线。`
    : '';
  const trendText = score >= 75
    ? '整体势能强，适合主动争取机会并放大已经形成的优势。'
    : score >= 60
      ? '处于稳步上升区间，适合持续积累并推进重要计划。'
      : score >= 45
        ? '处于转换区间，宜边行动边校准方向。'
        : '处于压力与调整区间，适合收拢目标、保存实力并等待转折。';
  return `${ganZhi}年，${daYun === '童限' ? '童年阶段' : `行${daYun}大运`}。${eventText}${trendText}`;
};

export const calculateLifeProfile = async (input: ExperienceProfileInput): Promise<CalculatedLifeProfile> => {
  const [year, month, day] = input.birthDate.split('-').map(Number);
  const [hour, minute] = input.birthTime.split(':').map(Number);
  const { Solar } = await import('lunar-javascript');
  const solar = Solar.fromYmdHms(year, month, day, hour, minute, 0);
  const eightChar = solar.getLunar().getEightChar();
  const yun = eightChar.getYun(input.gender === Gender.MALE ? 1 : 0);
  const daYuns = yun.getDaYun();

  return {
    pillars: [eightChar.getYear(), eightChar.getMonth(), eightChar.getDay(), eightChar.getTime()],
    startAge: yun.getStartYear() + 1,
    firstDaYun: daYuns?.[0]?.getGanZhi?.() || '',
    direction: yun.isForward() ? '顺行' : '逆行',
  };
};

export const buildExperienceChart = async (input: ExperienceProfileInput): Promise<ExperienceChartResult> => {
  const profile = await calculateLifeProfile(input);
  const birthYear = Number(input.birthDate.slice(0, 4));
  const currentAge = Math.max(1, Math.min(100, new Date().getFullYear() - birthYear + 1));
  const validExperiences = input.experiences
    .filter(item => item.title.trim() && Number.isFinite(item.year))
    .sort((left, right) => left.year - right.year);

  const firstDaYunIndex = Math.max(0, JIA_ZI.indexOf(profile.firstDaYun));
  const isForward = profile.direction === '顺行';
  const chartData: KLinePoint[] = Array.from({ length: 100 }, (_, index) => {
    const age = index + 1;
    const year = birthYear + index;
    const yearGanZhiIndex = ((year - 1984) % 60 + 60) % 60;
    const ganZhi = JIA_ZI[yearGanZhiIndex];
    const daYunStep = age < profile.startAge ? -1 : Math.floor((age - profile.startAge) / 10);
    const daYunIndex = daYunStep < 0
      ? -1
      : ((firstDaYunIndex + (isForward ? daYunStep : -daYunStep)) % 60 + 60) % 60;
    const daYun = daYunIndex < 0 ? '童限' : JIA_ZI[daYunIndex];
    const yearExperiences = validExperiences.filter(item => item.year === year);
    const score = clamp(scoreYear(ganZhi, daYun, profile.pillars[2]) + experienceAdjustment(year, validExperiences), 20, 95);
    const volatility = Math.abs(score - 50) / 10 + 3;
    const open = score >= 50
      ? score - Math.round(volatility * .3)
      : score + Math.round(volatility * .3);
    const close = score;
    const high = Math.min(100, score + Math.round(volatility * 1.5));
    const low = Math.max(0, score - Math.round(volatility * 1.2));
    return {
      age,
      year,
      ganZhi,
      daYun,
      open: Math.max(low, Math.min(high, open)),
      close,
      high,
      low,
      score,
      reason: reasonForScore(ganZhi, daYun, score, yearExperiences),
      events: yearExperiences.map(eventToTimeline),
    };
  });

  const visiblePast = chartData.filter(point => point.age <= currentAge);
  const currentPoint = chartData[currentAge - 1] || chartData[0];
  const peakPoint = visiblePast.reduce((best, point) => point.score > best.score ? point : best, visiblePast[0]);
  const turningPoint = visiblePast.reduce((best, point, index, points) => {
    if (index === 0) return best;
    const change = Math.abs(point.score - points[index - 1].score);
    const bestIndex = points.indexOf(best);
    const bestChange = bestIndex > 0 ? Math.abs(best.score - points[bestIndex - 1].score) : 0;
    return change > bestChange ? point : best;
  }, visiblePast[0]);

  return { profile, chartData, currentAge, currentPoint, peakPoint, turningPoint, recordedExperiences: validExperiences };
};
