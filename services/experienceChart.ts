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

export type FiveElement = '木' | '火' | '土' | '金' | '水';

export interface PillarDetail {
  label: '年柱' | '月柱' | '日柱' | '时柱';
  text: string;
  stem: string;
  branch: string;
  element: FiveElement;
  tenGod: string;
  naYin: string;
}

export interface ElementBalance {
  element: FiveElement;
  score: number;
  percentage: number;
}

export interface DecadeCycle {
  startAge: number;
  endAge: number;
  pillar: string;
  element: FiveElement;
}

export interface CalculatedLifeProfile {
  pillars: [string, string, string, string];
  pillarDetails: PillarDetail[];
  dayMaster: {
    stem: string;
    element: FiveElement;
    strength: '偏强' | '偏弱';
    usefulElements: FiveElement[];
  };
  elementBalance: ElementBalance[];
  decadeCycles: DecadeCycle[];
  startAge: number;
  firstDaYun: string;
  direction: string;
  summary: string;
}

export interface ExperienceChartResult {
  profile: CalculatedLifeProfile;
  chartData: KLinePoint[];
  currentAge: number;
  currentPoint: KLinePoint;
  peakPoint: KLinePoint;
  troughPoint: KLinePoint;
  turningPoint: KLinePoint;
  nextPeakPoint: KLinePoint;
  recordedExperiences: LifeExperience[];
}

const TIAN_GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const DI_ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const JIA_ZI = Array.from({ length: 60 }, (_, index) => TIAN_GAN[index % 10] + DI_ZHI[index % 12]);

const STEM_ELEMENT: Record<string, FiveElement> = {
  甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水',
};

const BRANCH_ELEMENT: Record<string, FiveElement> = {
  寅: '木', 卯: '木', 巳: '火', 午: '火', 辰: '土', 戌: '土', 丑: '土', 未: '土', 申: '金', 酉: '金', 亥: '水', 子: '水',
};

const ELEMENTS: FiveElement[] = ['木', '火', '土', '金', '水'];
const GENERATES: Record<FiveElement, FiveElement> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const CONTROLS: Record<FiveElement, FiveElement> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
const GENERATED_BY: Record<FiveElement, FiveElement> = { 木: '水', 火: '木', 土: '火', 金: '土', 水: '金' };
const BRANCH_CLASHES = [['子', '午'], ['丑', '未'], ['寅', '申'], ['卯', '酉'], ['辰', '戌'], ['巳', '亥']];
const BRANCH_COMBINATIONS = [['子', '丑'], ['寅', '亥'], ['卯', '戌'], ['辰', '酉'], ['巳', '申'], ['午', '未']];

const clamp = (value: number, min = 10, max = 96) => Math.max(min, Math.min(max, Math.round(value)));

const elementOf = (character: string): FiveElement => STEM_ELEMENT[character] || BRANCH_ELEMENT[character] || '木';

const stemPolarity = (stem: string) => ['甲', '丙', '戊', '庚', '壬'].includes(stem) ? '阳' : '阴';

const tenGod = (dayMaster: string, target: string) => {
  const dayElement = elementOf(dayMaster);
  const targetElement = elementOf(target);
  const samePolarity = stemPolarity(dayMaster) === stemPolarity(target);

  if (dayElement === targetElement) return samePolarity ? '比肩' : '劫财';
  if (GENERATES[dayElement] === targetElement) return samePolarity ? '食神' : '伤官';
  if (GENERATED_BY[dayElement] === targetElement) return samePolarity ? '偏印' : '正印';
  if (CONTROLS[dayElement] === targetElement) return samePolarity ? '偏财' : '正财';
  return samePolarity ? '七杀' : '正官';
};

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

const scoreYear = (yearGanZhi: string, daYun: string, profile: CalculatedLifeProfile) => {
  const dayMaster = profile.pillars[2][0];
  const dayBranch = profile.pillars[2][1];
  const dayElement = STEM_ELEMENT[dayMaster];
  const yearStem = yearGanZhi[0];
  const yearBranch = yearGanZhi[1];
  const yearElement = STEM_ELEMENT[yearStem];
  let score = 50;

  if (profile.dayMaster.usefulElements.includes(yearElement)) score += 9;
  else score -= 4;
  if (profile.dayMaster.usefulElements.includes(elementOf(yearBranch))) score += 5;
  else score -= 2;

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
  const daYuns = yun.getDaYun().filter((item: { getGanZhi: () => string }) => item.getGanZhi());
  const pillars: [string, string, string, string] = [eightChar.getYear(), eightChar.getMonth(), eightChar.getDay(), eightChar.getTime()];
  const dayMasterStem = eightChar.getDayGan();
  const dayMasterElement = elementOf(dayMasterStem);
  const rawPillars = [
    { label: '年柱' as const, text: pillars[0], naYin: eightChar.getYearNaYin() },
    { label: '月柱' as const, text: pillars[1], naYin: eightChar.getMonthNaYin() },
    { label: '日柱' as const, text: pillars[2], naYin: eightChar.getDayNaYin() },
    { label: '时柱' as const, text: pillars[3], naYin: eightChar.getTimeNaYin() },
  ];
  const pillarDetails: PillarDetail[] = rawPillars.map(item => ({
    ...item,
    stem: item.text[0],
    branch: item.text[1],
    element: elementOf(item.text[0]),
    tenGod: item.label === '日柱' ? '日主' : tenGod(dayMasterStem, item.text[0]),
  }));
  const rawElementScores = ELEMENTS.reduce<Record<FiveElement, number>>((scores, element) => {
    scores[element] = 1;
    return scores;
  }, {} as Record<FiveElement, number>);
  pillarDetails.forEach(item => {
    rawElementScores[elementOf(item.stem)] += 2.5;
    rawElementScores[elementOf(item.branch)] += 2.5;
  });
  const supportingElement = GENERATED_BY[dayMasterElement];
  const isWeak = rawElementScores[dayMasterElement] + rawElementScores[supportingElement] < 8.5;
  const usefulElements = isWeak
    ? [dayMasterElement, supportingElement]
    : ELEMENTS.filter(element => element !== dayMasterElement && element !== supportingElement);
  const totalElementScore = Object.values(rawElementScores).reduce((total, score) => total + score, 0);
  const elementBalance = ELEMENTS.map(element => ({
    element,
    score: rawElementScores[element],
    percentage: Math.round(rawElementScores[element] / totalElementScore * 100),
  }));
  const decadeCycles: DecadeCycle[] = daYuns.slice(0, 9).map((item: { getStartAge: () => number; getEndAge: () => number; getGanZhi: () => string }) => ({
    startAge: item.getStartAge(),
    endAge: item.getEndAge(),
    pillar: item.getGanZhi(),
    element: elementOf(item.getGanZhi()[0]),
  }));
  const strength = isWeak ? '偏弱' : '偏强';

  return {
    pillars,
    pillarDetails,
    dayMaster: {
      stem: dayMasterStem,
      element: dayMasterElement,
      strength,
      usefulElements,
    },
    elementBalance,
    decadeCycles,
    startAge: yun.getStartYear() + 1,
    firstDaYun: daYuns?.[0]?.getGanZhi?.() || '',
    direction: yun.isForward() ? '顺行' : '逆行',
    summary: `日主为${dayMasterStem}${dayMasterElement}，整体${strength}，喜用侧重${usefulElements.join('、')}。大运${yun.isForward() ? '顺行' : '逆行'}，约${yun.getStartYear() + 1}岁起运。`,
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
    const score = clamp(scoreYear(ganZhi, daYun, profile) + experienceAdjustment(year, validExperiences), 20, 95);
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
  const troughPoint = visiblePast.reduce((best, point) => point.score < best.score ? point : best, visiblePast[0]);
  const turningPoint = visiblePast.reduce((best, point, index, points) => {
    if (index === 0) return best;
    const change = Math.abs(point.score - points[index - 1].score);
    const bestIndex = points.indexOf(best);
    const bestChange = bestIndex > 0 ? Math.abs(best.score - points[bestIndex - 1].score) : 0;
    return change > bestChange ? point : best;
  }, visiblePast[0]);
  const futurePoints = chartData.slice(currentAge);
  const nextPeakPoint = futurePoints.length
    ? futurePoints.reduce((best, point) => point.score > best.score ? point : best, futurePoints[0])
    : currentPoint;

  return { profile, chartData, currentAge, currentPoint, peakPoint, troughPoint, turningPoint, nextPeakPoint, recordedExperiences: validExperiences };
};
